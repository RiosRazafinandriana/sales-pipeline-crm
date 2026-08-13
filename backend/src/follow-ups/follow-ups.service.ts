import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import type { MailAttachment } from 'src/mail-account/mail-attachment.util';
import { MailService } from 'src/mail-account/mail.service';
import { Column, Transition } from 'src/domain';
import { KanbanTransitionService } from 'src/kanban/kanban-transition.service';
import { ProjectsService } from 'src/projects/projects.service';
import type {
  FollowUpStatus,
  PostponeFollowUpDto,
  SaveFollowUpPolicyDto,
  SendFollowUpDto,
  SkipFollowUpDto,
} from './dto/follow-up.dto';
import {
  FollowUpsRepository,
  type FollowUpPolicyRecord,
  type FollowUpTaskRecord,
} from './follow-ups.repository';

@Injectable()
export class FollowUpsService implements OnModuleInit {
  private readonly logger = new Logger(FollowUpsService.name);
  private refreshing = false;

  constructor(
    private readonly repository: FollowUpsRepository,
    private readonly projects: ProjectsService,
    private readonly mail: MailService,
    private readonly kanbanTransitions: KanbanTransitionService,
  ) {}

  onModuleInit() {
    void this.refreshSafely();
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async refreshSafely(): Promise<void> {
    if (this.refreshing) return;
    this.refreshing = true;
    try {
      const due = await this.repository.refreshQueue();
      const transitions = new Map(
        due.map((task) => [task.lead_id, task.quote_id]),
      );
      for (const [leadId, quoteId] of transitions) {
        try {
          await this.kanbanTransitions.execute(
            Column.DEVIS_ENVOYE,
            Transition.DEVIS_ENVOYE_VERS_A_RELANCER,
            { idLead: leadId, idQuote: quoteId },
          );
        } catch (error) {
          // Un verrou de traitement actif est normal : le prochain passage
          // reprendra la transition sans dupliquer l'occurrence.
          this.logger.warn(
            `Transition de relance différée pour ${leadId}: ${this.message(error)}`,
          );
        }
      }
    } catch (error) {
      this.logger.error(
        `Actualisation des relances échouée: ${this.message(error)}`,
      );
    } finally {
      this.refreshing = false;
    }
  }

  async getPolicy(projectId: string, user: AuthenticatedUser) {
    await this.projects.requireAccessibleProject(user.id, projectId);
    return this.policyView(
      await this.repository.findPolicy(projectId),
      projectId,
    );
  }

  async savePolicy(
    projectId: string,
    dto: SaveFollowUpPolicyDto,
    user: AuthenticatedUser,
  ) {
    await this.projects.requireAccessibleProject(user.id, projectId);
    this.validatePolicy(dto);
    await this.repository.replacePolicy(projectId, dto, user.id);
    await this.refreshSafely();
    return this.getPolicy(projectId, user);
  }

  async list(
    projectId: string,
    status: FollowUpStatus | undefined,
    user: AuthenticatedUser,
  ) {
    await this.projects.requireAccessibleProject(user.id, projectId);
    await this.refreshSafely();
    const tasks = await this.repository.listTasks(projectId, status);
    const priority: Record<FollowUpStatus, number> = {
      pending_approval: 0,
      sending: 0,
      scheduled: 1,
      sent: 2,
      skipped: 3,
      cancelled: 4,
    };
    return tasks
      .map((task) => this.taskView(task))
      .sort(
        (left, right) =>
          priority[left.status] - priority[right.status] ||
          new Date(left.scheduledAt).getTime() -
            new Date(right.scheduledAt).getTime(),
      );
  }

  async send(
    id: string,
    dto: SendFollowUpDto,
    attachments: MailAttachment[],
    user: AuthenticatedUser,
  ) {
    const task = await this.requireTaskAccess(id, user);
    const { lead } = this.repository.requireQuote(task);
    if (!lead.email) {
      throw new BadRequestException(
        "Le lead n'a pas d'adresse e-mail pour cette relance.",
      );
    }
    if (!(await this.repository.claim(id, user.id))) {
      this.repository.conflict(
        'Cette relance a déjà été traitée ou réservée par un autre commercial.',
      );
    }

    let result: Awaited<ReturnType<MailService['sendMail']>>;
    try {
      result = await this.mail.sendMail(
        user,
        {
          usage: 'follow_ups',
          projectId: task.project_id,
          to: lead.email,
          subject: dto.subject,
          body: dto.body,
          htmlBody: dto.htmlBody,
        },
        attachments,
      );
    } catch (error) {
      try {
        await this.repository.releaseClaim(id, user.id, this.message(error));
      } catch (releaseError) {
        this.logger.error(
          `Relance ${id} bloquée après erreur d'envoi: ${this.message(releaseError)}`,
        );
      }
      throw error;
    }

    // Une réponse réseau peut être perdue après le commit PostgreSQL. La RPC
    // est donc idempotente et peut être rejouée sans créer une interaction en
    // double. Après trois échecs, la ligne reste `sending` : on préfère une
    // vérification humaine à un second e-mail potentiellement identique.
    let persistenceError: unknown;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        await this.repository.markSent(id, user.id, dto.subject, dto.body);
        return result;
      } catch (error) {
        persistenceError = error;
      }
    }
    this.logger.error(
      `E-mail de relance ${id} envoyé mais finalisation impossible: ${this.message(persistenceError)}`,
    );
    throw persistenceError;
  }

  async postpone(
    id: string,
    dto: PostponeFollowUpDto,
    user: AuthenticatedUser,
  ) {
    await this.requireTaskAccess(id, user);
    const scheduledAt = new Date(dto.scheduledAt);
    if (
      Number.isNaN(scheduledAt.getTime()) ||
      scheduledAt.getTime() <= Date.now()
    ) {
      throw new BadRequestException('Choisissez une date de report future.');
    }
    if (!(await this.repository.postpone(id, scheduledAt.toISOString()))) {
      this.repository.conflict('Cette relance ne peut plus être reportée.');
    }
    return { success: true };
  }

  async skip(id: string, dto: SkipFollowUpDto, user: AuthenticatedUser) {
    await this.requireTaskAccess(id, user);
    if (!(await this.repository.skip(id, dto.reason))) {
      this.repository.conflict('Cette relance ne peut plus être ignorée.');
    }
    return { success: true };
  }

  private async requireTaskAccess(id: string, user: AuthenticatedUser) {
    const task = await this.repository.findTask(id);
    if (!task) throw new NotFoundException('Relance introuvable.');
    await this.projects.requireAccessibleProject(user.id, task.project_id);
    return task;
  }

  private validatePolicy(dto: SaveFollowUpPolicyDto) {
    if (dto.isActive && dto.steps.length === 0) {
      throw new BadRequestException(
        'Ajoutez au moins une étape avant d’activer les relances.',
      );
    }
    const days = dto.steps.map((step) => step.delayDays);
    if (new Set(days).size !== days.length) {
      throw new BadRequestException(
        'Chaque étape doit avoir un délai différent.',
      );
    }
    if (days.some((day, index) => index > 0 && day <= days[index - 1])) {
      throw new BadRequestException(
        'Les étapes doivent être classées par délai croissant.',
      );
    }
    try {
      new Intl.DateTimeFormat('fr-FR', { timeZone: dto.timezone }).format();
    } catch {
      throw new BadRequestException('Fuseau horaire invalide.');
    }
  }

  private policyView(policy: FollowUpPolicyRecord | null, projectId: string) {
    if (!policy) {
      return {
        id: null,
        projectId,
        isActive: false,
        approvalRequired: true,
        sendTime: '09:00',
        timezone: 'Europe/Paris',
        steps: [],
        updatedAt: null,
      };
    }
    return {
      id: policy.id,
      projectId: policy.project_id,
      isActive: policy.is_active,
      approvalRequired: policy.approval_required,
      sendTime: policy.send_time.slice(0, 5),
      timezone: policy.timezone,
      steps: (policy.follow_up_policy_steps ?? [])
        .filter((step) => step.is_active)
        .sort((left, right) => left.position - right.position)
        .map((step) => ({
          id: step.id,
          position: step.position,
          delayDays: step.delay_days,
          label: step.label,
        })),
      updatedAt: policy.updated_at,
    };
  }

  private taskView(task: FollowUpTaskRecord) {
    const { quote, lead } = this.repository.requireQuote(task);
    return {
      id: task.id,
      projectId: task.project_id,
      quoteId: quote.id,
      quoteNumber: quote.devis_number ?? 'Sans numéro',
      leadId: lead.id,
      leadName: lead.full_name ?? 'Lead sans nom',
      leadEmail: lead.email,
      stepLabel: task.step_label,
      delayDays: task.delay_days,
      scheduledAt: task.scheduled_at,
      status: task.status,
      sentAt: task.sent_at,
      skippedAt: task.skipped_at,
      skipReason: task.skip_reason,
      lastError: task.last_error,
      attemptCount: task.attempt_count,
    };
  }

  private message(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
