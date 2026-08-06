import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  PreconditionFailedException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { google } from 'googleapis';
import { Agent as HttpsAgent } from 'node:https';
import * as nodemailer from 'nodemailer';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { Canal, InteractionsType, StatutMessage } from 'src/domain';
import { InteractionsService } from 'src/interactions/interactions.service';
import { SendMailDto } from './dto/send-mail.dto';
import type { MailAttachment } from './mail-attachment.util';
import { MailRepository } from './mail.repository';
import type { MailAccountRow } from './mail.repository';
import { decrypt, encrypt } from './utils/crypto.util';

const GOOGLE_PROVIDER = 'GMAIL' as const;
const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const OAUTH_STATE_PURPOSE = 'google-mail-oauth';
const CONNECTION_HEALTH_TTL_MS = 5 * 60 * 1000;
const RECONNECT_REQUIRED_MESSAGE =
  'La connexion Gmail a expiré. Reconnectez votre compte Google dans les paramètres e-mail.';
const GOOGLE_HTTPS_AGENT = new HttpsAgent({ family: 4, keepAlive: true });

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    private readonly mailRepository: MailRepository,
    private readonly jwtService: JwtService,
    private readonly interactionsService: InteractionsService,
  ) {}

  async getGoogleAuthUrl(userId: string): Promise<string> {
    const state = await this.jwtService.signAsync(
      { sub: userId, purpose: OAUTH_STATE_PURPOSE },
      {
        secret: this.getOAuthStateSecret(),
        expiresIn: 10 * 60,
      },
    );

    return this.createOAuthClient().generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: [
        'https://www.googleapis.com/auth/gmail.send',
        'https://www.googleapis.com/auth/userinfo.email',
        GOOGLE_CALENDAR_SCOPE,
      ],
      state,
    });
  }

  async handleGoogleCallback(code: string, state: string) {
    const payload = await this.jwtService.verifyAsync<{
      sub?: string;
      purpose?: string;
    }>(state, {
      secret: this.getOAuthStateSecret(),
    });

    if (!payload.sub || payload.purpose !== OAUTH_STATE_PURPOSE) {
      throw new BadRequestException('État OAuth Google invalide.');
    }

    const oauth2Client = this.createOAuthClient();
    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.refresh_token) {
      throw new BadRequestException(
        "Impossible d'obtenir le Refresh Token Google.",
      );
    }

    oauth2Client.setCredentials(tokens);
    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const userInfo = await oauth2.userinfo.get();
    const userEmail = userInfo.data.email;

    if (!userEmail) {
      throw new BadRequestException(
        "Google n'a pas retourné l'adresse e-mail du compte.",
      );
    }

    return this.mailRepository.upsertMailAccount({
      userId: payload.sub,
      provider: GOOGLE_PROVIDER,
      email: userEmail,
      encryptedRefreshToken: encrypt(tokens.refresh_token),
      grantedScopes: (tokens.scope ?? '').split(' ').filter(Boolean),
    });
  }

  async getAccount(userId: string) {
    const account = await this.mailRepository.findAccountByUserAndProvider(
      userId,
      GOOGLE_PROVIDER,
    );

    if (!account) {
      return {
        connected: false as const,
        status: 'disconnected' as const,
      };
    }

    if (account.connection_status === 'reconnect_required') {
      return this.toReconnectRequiredAccount(account);
    }

    if (!this.isHealthCheckFresh(account.last_verified_at)) {
      try {
        await this.createVerifiedOAuthClient(account);
        account.last_verified_at = new Date().toISOString();
        account.last_error = null;
      } catch (error) {
        if (error instanceof PreconditionFailedException) {
          return this.toReconnectRequiredAccount(account);
        }

        this.logger.warn(
          `Vérification Gmail temporairement impossible pour ${account.email}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        account.last_error =
          'La vérification Google est temporairement indisponible.';
      }
    }

    return {
      connected: true as const,
      status: 'connected' as const,
      provider: account.provider,
      email: account.email,
      connectedAt: account.updated_at,
      lastVerifiedAt: account.last_verified_at,
      verificationError: account.last_error,
      calendarConnected: (account.granted_scopes ?? []).includes(
        GOOGLE_CALENDAR_SCOPE,
      ),
    };
  }

  async sendMail(
    user: AuthenticatedUser,
    dto: SendMailDto,
    attachments: MailAttachment[] = [],
  ) {
    const unresolvedVariables = this.findUnresolvedTemplateVariables(
      dto.subject,
      dto.body,
      dto.htmlBody,
    );
    if (unresolvedVariables.length > 0) {
      throw new BadRequestException(
        `Renseignez les variables avant l'envoi : ${unresolvedVariables.join(', ')}.`,
      );
    }

    const account = await this.mailRepository.findAccountByUserAndProvider(
      user.id,
      GOOGLE_PROVIDER,
    );

    if (!account) {
      throw new NotFoundException(
        'Aucun compte Gmail connecté pour cet utilisateur.',
      );
    }

    const client = await this.createVerifiedOAuthClient(account);

    const messageBuilder = nodemailer.createTransport({
      streamTransport: true,
      buffer: true,
      disableFileAccess: true,
      disableUrlAccess: true,
    });

    const compiledMessage = await messageBuilder.sendMail({
      from: account.email,
      to: dto.to,
      subject: dto.subject,
      text: dto.body,
      html: dto.htmlBody ?? undefined,
      attachments,
      newline: 'unix',
    });

    if (!Buffer.isBuffer(compiledMessage.message)) {
      throw new InternalServerErrorException(
        "Le message n'a pas pu être préparé.",
      );
    }

    const gmail = google.gmail({ version: 'v1', auth: client });
    let sentMessage: { id?: string | null } | null = null;
    try {
      const response = await gmail.users.messages.send({
        userId: 'me',
        requestBody: {
          raw: compiledMessage.message.toString('base64url'),
        },
      });
      sentMessage = response.data;
    } catch (error) {
      await this.throwGoogleRequestError(account, error);
    }
    if (!sentMessage) {
      throw new InternalServerErrorException(
        "Google n'a retourné aucune confirmation d'envoi.",
      );
    }
    const messageId = sentMessage.id ?? compiledMessage.messageId;

    let interactionRecorded = false;
    if (dto.qualifiedLeadId) {
      try {
        await this.interactionsService.create(
          {
            qualifiedLeadId: dto.qualifiedLeadId,
            type: InteractionsType.MESSAGE,
            canal: Canal.GMAIL,
            contenu: `Objet : ${dto.subject}\n\n${dto.body}`,
            statutCommunication: StatutMessage.ENVOYE,
          },
          user,
        );
        interactionRecorded = true;
      } catch (error) {
        this.logger.warn(
          `E-mail ${messageId} envoyé, mais interaction non enregistrée: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    return {
      messageId,
      accepted: [dto.to],
      rejected: [],
      interactionRecorded,
    };
  }

  private findUnresolvedTemplateVariables(
    ...contents: Array<string | undefined>
  ): string[] {
    const variables = new Set<string>();
    const tokenPattern = /{{\s*([a-z][a-z0-9_]{1,49})\s*}}/g;

    for (const content of contents) {
      if (!content) continue;
      for (const match of content.matchAll(tokenPattern)) {
        variables.add(match[1]);
      }
    }

    return [...variables];
  }

  async disconnect(userId: string): Promise<void> {
    await this.mailRepository.deleteAccount(userId, GOOGLE_PROVIDER);
  }

  async getGoogleCalendarClient(userId: string) {
    const account = await this.mailRepository.findAccountByUserAndProvider(
      userId,
      GOOGLE_PROVIDER,
    );
    if (!account) {
      throw new NotFoundException('Aucun compte Google connecté.');
    }
    if (!(account.granted_scopes ?? []).includes(GOOGLE_CALENDAR_SCOPE)) {
      throw new PreconditionFailedException(
        'Reconnectez Google pour autoriser la synchronisation Calendar.',
      );
    }
    return this.createVerifiedOAuthClient(account);
  }

  getFrontendRedirectUrl(status: 'connected' | 'error'): string {
    const frontendUrl =
      process.env.FRONTEND_URL ??
      process.env.FRONTEND_URL_LOCAL ??
      'http://localhost:5173';

    try {
      const redirectUrl = new URL('/commercial/settings/mail', frontendUrl);
      redirectUrl.searchParams.set('status', status);
      return redirectUrl.toString();
    } catch {
      throw new InternalServerErrorException("L'URL du frontend est invalide.");
    }
  }

  private createOAuthClient() {
    const clientId = process.env.GMAIL_CLIENT_ID;
    const clientSecret = process.env.GMAIL_CLIENT_SECRET;
    const redirectUri = process.env.GMAIL_REDIRECT_URI;

    if (!clientId || !clientSecret || !redirectUri) {
      throw new ServiceUnavailableException(
        "L'intégration Gmail n'est pas configurée.",
      );
    }

    return new google.auth.OAuth2({
      clientId,
      clientSecret,
      redirectUri,
      transporterOptions: {
        agent: GOOGLE_HTTPS_AGENT,
      },
    });
  }

  private async createVerifiedOAuthClient(account: MailAccountRow) {
    if (account.connection_status === 'reconnect_required') {
      throw new PreconditionFailedException(RECONNECT_REQUIRED_MESSAGE);
    }

    const refreshToken = decrypt(account.encrypted_refresh_token);
    const client = this.createOAuthClient();
    client.setCredentials({ refresh_token: refreshToken });

    try {
      await client.getAccessToken();
    } catch (error) {
      await this.throwGoogleRequestError(account, error);
    }

    await this.mailRepository.updateConnectionHealth(
      account.user_id,
      account.provider,
      'connected',
      null,
    );
    return client;
  }

  private async throwGoogleRequestError(
    account: MailAccountRow,
    error: unknown,
  ): Promise<never> {
    if (this.isInvalidGrant(error)) {
      await this.mailRepository.updateConnectionHealth(
        account.user_id,
        account.provider,
        'reconnect_required',
        'invalid_grant',
      );
      throw new PreconditionFailedException(RECONNECT_REQUIRED_MESSAGE);
    }

    this.logger.error(
      `Google Gmail est temporairement indisponible pour ${account.email}`,
      error instanceof Error ? error.stack : String(error),
    );
    throw new ServiceUnavailableException(
      "Google Gmail est temporairement indisponible. Réessayez l'envoi dans quelques instants.",
    );
  }

  private isInvalidGrant(error: unknown): boolean {
    if (error instanceof Error && error.message === 'invalid_grant') {
      return true;
    }

    if (!error || typeof error !== 'object') {
      return false;
    }

    const response = (error as { response?: { data?: unknown } }).response;
    const data = response?.data;
    if (!data || typeof data !== 'object') {
      return false;
    }

    return (data as { error?: unknown }).error === 'invalid_grant';
  }

  private isHealthCheckFresh(lastVerifiedAt: string | null): boolean {
    if (!lastVerifiedAt) return false;
    const verifiedAt = new Date(lastVerifiedAt).getTime();
    return (
      Number.isFinite(verifiedAt) &&
      Date.now() - verifiedAt < CONNECTION_HEALTH_TTL_MS
    );
  }

  private toReconnectRequiredAccount(account: MailAccountRow) {
    return {
      connected: false as const,
      status: 'reconnect_required' as const,
      provider: account.provider,
      email: account.email,
      connectedAt: account.updated_at,
      lastVerifiedAt: account.last_verified_at,
      verificationError: account.last_error,
      calendarConnected: (account.granted_scopes ?? []).includes(
        GOOGLE_CALENDAR_SCOPE,
      ),
    };
  }

  private getOAuthStateSecret(): string {
    const secret =
      process.env.MAIL_OAUTH_STATE_SECRET ?? process.env.JWT_ACCESS_SECRET;

    if (!secret) {
      throw new ServiceUnavailableException(
        "L'intégration Gmail n'est pas configurée.",
      );
    }

    return secret;
  }
}
