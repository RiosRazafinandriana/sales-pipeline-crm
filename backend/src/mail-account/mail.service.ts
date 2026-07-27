import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { google } from 'googleapis';
import * as nodemailer from 'nodemailer';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import {
  Canal,
  InteractionType,
  StatutCommunication,
} from 'src/interactions/interactions.constants';
import { InteractionsService } from 'src/interactions/interactions.service';
import { SendMailDto } from './dto/send-mail.dto';
import type { MailAttachment } from './mail-attachment.util';
import { MailRepository } from './mail.repository';
import { decrypt, encrypt } from './utils/crypto.util';

const GOOGLE_PROVIDER = 'GMAIL' as const;
const OAUTH_STATE_PURPOSE = 'google-mail-oauth';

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
    });
  }

  async getAccount(userId: string) {
    const account = await this.mailRepository.findAccountByUserAndProvider(
      userId,
      GOOGLE_PROVIDER,
    );

    if (!account) {
      return { connected: false as const };
    }

    return {
      connected: true as const,
      provider: account.provider,
      email: account.email,
      connectedAt: account.updated_at,
    };
  }

  async sendMail(
    user: AuthenticatedUser,
    dto: SendMailDto,
    attachments: MailAttachment[] = [],
  ) {
    const account = await this.mailRepository.findAccountByUserAndProvider(
      user.id,
      GOOGLE_PROVIDER,
    );

    if (!account) {
      throw new NotFoundException(
        'Aucun compte Gmail connecté pour cet utilisateur.',
      );
    }

    const refreshToken = decrypt(account.encrypted_refresh_token);
    const client = this.createOAuthClient();
    client.setCredentials({ refresh_token: refreshToken });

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
      attachments,
      newline: 'unix',
    });

    if (!Buffer.isBuffer(compiledMessage.message)) {
      throw new InternalServerErrorException(
        "Le message n'a pas pu être préparé.",
      );
    }

    const gmail = google.gmail({ version: 'v1', auth: client });
    const { data: sentMessage } = await gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        raw: compiledMessage.message.toString('base64url'),
      },
    });
    const messageId = sentMessage.id ?? compiledMessage.messageId;

    let interactionRecorded = false;
    if (dto.qualifiedLeadId) {
      try {
        await this.interactionsService.create(
          {
            qualifiedLeadId: dto.qualifiedLeadId,
            type: InteractionType.MESSAGE,
            canal: Canal.GMAIL,
            contenu: `Objet : ${dto.subject}\n\n${dto.body}`,
            statutCommunication: StatutCommunication.ENVOYE,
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

  async disconnect(userId: string): Promise<void> {
    await this.mailRepository.deleteAccount(userId, GOOGLE_PROVIDER);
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

    return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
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
