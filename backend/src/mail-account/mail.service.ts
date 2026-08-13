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
import { ProjectsService } from 'src/projects/projects.service';
import { SendMailDto } from './dto/send-mail.dto';
import type { MailAttachment } from './mail-attachment.util';
import { MailRepository } from './mail.repository';
import type { MailAccountRow, MailAccountUsage } from './mail.repository';
import { decrypt, encrypt } from './utils/crypto.util';

const GOOGLE_PROVIDER = 'GMAIL' as const;
const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const OAUTH_STATE_PURPOSE = 'google-mail-oauth';
const CONNECTION_HEALTH_TTL_MS = 5 * 60 * 1000;
const RECONNECT_REQUIRED_MESSAGE =
  'La connexion Gmail a expiré. Reconnectez votre compte Google dans les paramètres e-mail.';
const GOOGLE_HTTPS_AGENT = new HttpsAgent({ family: 4, keepAlive: true });

type MailOAuthContext = {
  projectId?: string;
  destination: 'commercial' | 'client';
};

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    private readonly mailRepository: MailRepository,
    private readonly jwtService: JwtService,
    private readonly interactionsService: InteractionsService,
    private readonly projectsService: ProjectsService,
  ) {}

  async getGoogleAuthUrl(
    userId: string,
    context: MailOAuthContext = { destination: 'commercial' },
  ): Promise<string> {
    if (context.projectId) {
      await this.projectsService.requireOwnedProject(userId, context.projectId);
    }
    const state = await this.jwtService.signAsync(
      {
        sub: userId,
        purpose: OAUTH_STATE_PURPOSE,
        projectId: context.projectId,
        destination: context.destination,
      },
      {
        secret: this.getOAuthStateSecret(),
        expiresIn: 10 * 60,
      },
    );

    return this.createOAuthClient().generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent select_account',
      scope: [
        'https://www.googleapis.com/auth/gmail.send',
        'https://www.googleapis.com/auth/userinfo.email',
        GOOGLE_CALENDAR_SCOPE,
      ],
      state,
    });
  }

  async handleGoogleCallback(code: string, state: string) {
    const payload = await this.verifyOAuthState(state);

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

    const account = await this.mailRepository.upsertMailAccount({
      userId: payload.sub,
      provider: GOOGLE_PROVIDER,
      email: userEmail,
      encryptedRefreshToken: encrypt(tokens.refresh_token),
      grantedScopes: (tokens.scope ?? '').split(' ').filter(Boolean),
    });
    const usages = [
      'general',
      'quotes',
      'follow_ups',
      ...(account.granted_scopes?.includes(GOOGLE_CALENDAR_SCOPE)
        ? (['calendar'] as const)
        : []),
    ] as const;
    if (payload.projectId) {
      await this.projectsService.requireOwnedProject(
        payload.sub,
        payload.projectId,
      );
      await this.mailRepository.assignMissingProjectUsages(
        payload.projectId,
        account.id,
        usages,
        payload.sub,
      );
    } else {
      await this.mailRepository.assignMissingUsages(
        payload.sub,
        account.id,
        usages,
      );
    }
    return {
      account,
      context: {
        projectId: payload.projectId,
        destination:
          payload.destination === 'client'
            ? ('client' as const)
            : ('commercial' as const),
      },
    };
  }

  async getOAuthContext(state: string): Promise<MailOAuthContext> {
    const payload = await this.verifyOAuthState(state);
    return {
      projectId: payload.projectId,
      destination: payload.destination === 'client' ? 'client' : 'commercial',
    };
  }

  async getAccount(userId: string, projectId?: string) {
    const [account, calendarAccount] = await Promise.all([
      this.resolveAccount(userId, 'general', projectId),
      this.resolveAccount(userId, 'calendar', projectId),
    ]);
    const calendarConnected = Boolean(
      calendarAccount?.connection_status === 'connected' &&
      (calendarAccount.granted_scopes ?? []).includes(GOOGLE_CALENDAR_SCOPE),
    );

    if (!account) {
      return {
        connected: false as const,
        status: 'disconnected' as const,
        calendarConnected,
      };
    }

    if (account.connection_status === 'reconnect_required') {
      return {
        ...this.toReconnectRequiredAccount(account),
        calendarConnected,
      };
    }

    if (!this.isHealthCheckFresh(account.last_verified_at)) {
      try {
        await this.createVerifiedOAuthClient(account);
        account.last_verified_at = new Date().toISOString();
        account.last_error = null;
      } catch (error) {
        if (error instanceof PreconditionFailedException) {
          return {
            ...this.toReconnectRequiredAccount(account),
            calendarConnected,
          };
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
      calendarConnected,
    };
  }

  async getAccounts(userId: string, projectId?: string) {
    if (projectId) {
      await this.projectsService.requireAccessibleProject(userId, projectId);
    }
    const [personalAccounts, personalAssignments, projectAssignments] =
      await Promise.all([
        this.mailRepository.listAccountsByUser(userId),
        this.mailRepository.listAssignments(userId),
        projectId
          ? this.mailRepository.listProjectAssignments(projectId)
          : Promise.resolve({}),
      ]);

    const sharedAccounts = await Promise.all(
      [...new Set(Object.values(projectAssignments).filter(Boolean))].map(
        (accountId) => this.mailRepository.findAccountById(accountId as string),
      ),
    );
    const accounts = [
      ...personalAccounts,
      ...sharedAccounts.filter(Boolean),
    ].filter(
      (account, index, all) =>
        account &&
        all.findIndex((candidate) => candidate?.id === account.id) === index,
    ) as MailAccountRow[];
    const assignments = Object.fromEntries(
      (['general', 'quotes', 'follow_ups', 'calendar'] as const).map(
        (usage) => {
          const sharedId = projectAssignments[usage];
          const shared = accounts.find((account) => account.id === sharedId);
          const personalId = personalAssignments[usage];
          const resolvedId =
            (shared?.connection_status === 'connected'
              ? shared.id
              : undefined) ??
            personalId ??
            sharedId ??
            null;
          return [usage, resolvedId];
        },
      ),
    ) as Record<MailAccountUsage, string | null>;

    return {
      accounts: accounts.map((account) => ({
        id: account.id,
        connected: account.connection_status === 'connected',
        status: account.connection_status,
        provider: account.provider,
        email: account.email,
        connectedAt: account.updated_at,
        lastVerifiedAt: account.last_verified_at,
        verificationError: account.last_error,
        calendarConnected: (account.granted_scopes ?? []).includes(
          GOOGLE_CALENDAR_SCOPE,
        ),
        scope: personalAccounts.some((item) => item.id === account.id)
          ? ('personal' as const)
          : ('project' as const),
        usages: (
          Object.entries(assignments) as Array<
            [MailAccountUsage, string | null]
          >
        )
          .filter(([, accountId]) => accountId === account.id)
          .map(([usage]) => usage),
      })),
      assignments,
      projectAssignments: Object.fromEntries(
        (['general', 'quotes', 'follow_ups', 'calendar'] as const).map(
          (usage) => [usage, projectAssignments[usage] ?? null],
        ),
      ),
      assignmentSources: Object.fromEntries(
        (['general', 'quotes', 'follow_ups', 'calendar'] as const).map(
          (usage) => [
            usage,
            assignments[usage] &&
            projectAssignments[usage] === assignments[usage]
              ? 'project'
              : assignments[usage]
                ? 'personal'
                : null,
          ],
        ),
      ),
    };
  }

  async getProjectAccounts(projectId: string, clientId: string) {
    await this.projectsService.requireOwnedProject(clientId, projectId);
    const [accounts, assignments] = await Promise.all([
      this.mailRepository.listAccountsByUser(clientId),
      this.mailRepository.listProjectAssignments(projectId),
    ]);
    return {
      projectId,
      accounts: accounts.map((account) =>
        this.accountView(account, assignments),
      ),
      assignments: Object.fromEntries(
        (['general', 'quotes', 'follow_ups', 'calendar'] as const).map(
          (usage) => [usage, assignments[usage] ?? null],
        ),
      ),
    };
  }

  async assignProjectUsage(
    projectId: string,
    clientId: string,
    accountId: string,
    usage: MailAccountUsage,
  ) {
    await this.projectsService.requireOwnedProject(clientId, projectId);
    const account = await this.mailRepository.findAccountByIdForUser(
      clientId,
      accountId,
    );
    if (!account)
      throw new NotFoundException('Compte e-mail partagé introuvable.');
    if (
      usage === 'calendar' &&
      !(account.granted_scopes ?? []).includes(GOOGLE_CALENDAR_SCOPE)
    ) {
      throw new PreconditionFailedException(
        "Ce compte n'autorise pas Google Calendar. Reconnectez-le d'abord.",
      );
    }
    await this.mailRepository.assignProjectUsage(
      projectId,
      accountId,
      usage,
      clientId,
    );
    return this.getProjectAccounts(projectId, clientId);
  }

  async unassignProjectUsage(
    projectId: string,
    clientId: string,
    usage: MailAccountUsage,
  ) {
    await this.projectsService.requireOwnedProject(clientId, projectId);
    await this.mailRepository.unassignProjectUsage(projectId, usage);
    return this.getProjectAccounts(projectId, clientId);
  }

  async assignUsage(
    userId: string,
    accountId: string,
    usage: MailAccountUsage,
  ) {
    const account = await this.mailRepository.findAccountByIdForUser(
      userId,
      accountId,
    );
    if (!account) throw new NotFoundException('Compte e-mail introuvable.');
    if (
      usage === 'calendar' &&
      !(account.granted_scopes ?? []).includes(GOOGLE_CALENDAR_SCOPE)
    ) {
      throw new PreconditionFailedException(
        "Ce compte n'autorise pas Google Calendar. Reconnectez-le d'abord.",
      );
    }
    await this.mailRepository.assignUsage(userId, accountId, usage);
    return this.getAccounts(userId);
  }

  async unassignUsage(userId: string, usage: MailAccountUsage) {
    await this.mailRepository.unassignUsage(userId, usage);
    return this.getAccounts(userId);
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

    const usage = dto.usage ?? 'general';
    const account = await this.resolveAccount(user.id, usage, dto.projectId);

    if (!account) {
      throw new NotFoundException(
        `Aucun compte Gmail n'est affecté à l'usage « ${this.usageLabel(usage)} ».`,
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

  async disconnect(userId: string, accountId?: string): Promise<void> {
    const resolvedAccount = accountId
      ? await this.mailRepository.findAccountByIdForUser(userId, accountId)
      : await this.mailRepository.findAccountForUsage(userId, 'general');
    if (!resolvedAccount)
      throw new NotFoundException('Compte e-mail introuvable.');
    await this.mailRepository.deleteAccount(userId, resolvedAccount.id);
  }

  async getGoogleCalendarClient(userId: string, projectId?: string) {
    const account = await this.resolveAccount(userId, 'calendar', projectId);
    if (!account) {
      throw new NotFoundException(
        "Aucun compte Google n'est affecté à Google Calendar.",
      );
    }
    if (!(account.granted_scopes ?? []).includes(GOOGLE_CALENDAR_SCOPE)) {
      throw new PreconditionFailedException(
        'Reconnectez Google pour autoriser la synchronisation Calendar.',
      );
    }
    return this.createVerifiedOAuthClient(account);
  }

  getFrontendRedirectUrl(
    status: 'connected' | 'error',
    context: MailOAuthContext = { destination: 'commercial' },
  ): string {
    const frontendUrl =
      process.env.FRONTEND_URL ??
      process.env.FRONTEND_URL_LOCAL ??
      'http://localhost:5173';

    try {
      const redirectUrl = new URL(
        context.destination === 'client'
          ? '/client/settings'
          : '/commercial/settings/mail',
        frontendUrl,
      );
      redirectUrl.searchParams.set('status', status);
      if (context.projectId) {
        redirectUrl.searchParams.set('projectId', context.projectId);
      }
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

  private async resolveAccount(
    userId: string,
    usage: MailAccountUsage,
    projectId?: string,
  ): Promise<MailAccountRow | null> {
    if (projectId) {
      await this.projectsService.requireAccessibleProject(userId, projectId);
    }
    const [shared, personal] = await Promise.all([
      projectId
        ? this.mailRepository.findAccountForProjectUsage(projectId, usage)
        : Promise.resolve(null),
      this.mailRepository.findAccountForUsage(userId, usage),
    ]);

    if (shared?.connection_status === 'connected') return shared;
    if (personal?.connection_status === 'connected') return personal;
    return shared ?? personal;
  }

  private accountView(
    account: MailAccountRow,
    assignments: Partial<Record<MailAccountUsage, string>>,
  ) {
    return {
      id: account.id,
      connected: account.connection_status === 'connected',
      status: account.connection_status,
      provider: account.provider,
      email: account.email,
      connectedAt: account.updated_at,
      lastVerifiedAt: account.last_verified_at,
      verificationError: account.last_error,
      calendarConnected: (account.granted_scopes ?? []).includes(
        GOOGLE_CALENDAR_SCOPE,
      ),
      usages: (Object.entries(assignments) as Array<[MailAccountUsage, string]>)
        .filter(([, accountId]) => accountId === account.id)
        .map(([usage]) => usage),
    };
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
      account.id,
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
        account.id,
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

  private usageLabel(usage: MailAccountUsage): string {
    const labels: Record<MailAccountUsage, string> = {
      general: 'e-mails généraux',
      quotes: 'envoi de devis',
      follow_ups: 'relances',
      calendar: 'Google Calendar',
    };
    return labels[usage];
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

  private async verifyOAuthState(state: string) {
    const payload = await this.jwtService.verifyAsync<{
      sub?: string;
      purpose?: string;
      projectId?: string;
      destination?: 'commercial' | 'client';
    }>(state, {
      secret: this.getOAuthStateSecret(),
    });

    if (!payload.sub || payload.purpose !== OAUTH_STATE_PURPOSE) {
      throw new BadRequestException('État OAuth Google invalide.');
    }
    return payload as {
      sub: string;
      purpose: string;
      projectId?: string;
      destination?: 'commercial' | 'client';
    };
  }
}
