import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ProjectsService } from 'src/projects/projects.service';
import { KanbanRepository } from './kanban.repository';
import type { TreatmentMode } from './dto/treatment.dto';

@Injectable()
export class KanbanService {
  constructor(
    private readonly kanbanRepository: KanbanRepository,
    private readonly projectsService: ProjectsService,
  ) {}

  async getLeadsByStatus(
    userId: string,
    status: string[],
    projectId: string,
    search?: string,
  ) {
    await this.projectsService.requireAccessibleProject(userId, projectId);
    const leads = await this.kanbanRepository.getLeadsByStatus(
      status,
      projectId,
      search,
    );

    return leads;
  }

  async acquireTreatment(
    userId: string,
    leadId: string,
    mode: TreatmentMode,
    actionId?: string,
  ) {
    await this.requireLeadAccess(userId, leadId);
    const acquired = await this.kanbanRepository.acquireLeadTreatment(
      leadId,
      userId,
      mode,
      actionId,
    );
    if (!acquired) {
      const current =
        await this.kanbanRepository.getLeadTreatmentSnapshot(leadId);
      throw new ConflictException(
        current ? this.getLockConflictMessage(current) : 'Lead introuvable.',
      );
    }
    return this.getTreatment(userId, leadId);
  }

  async heartbeatTreatment(userId: string, leadId: string) {
    await this.requireLeadAccess(userId, leadId);
    const renewed = await this.kanbanRepository.heartbeatLeadTreatment(
      leadId,
      userId,
    );
    if (!renewed) {
      throw new ConflictException(
        'Le verrou de traitement a expiré ou appartient à un autre commercial.',
      );
    }
    return this.getTreatment(userId, leadId);
  }

  async releaseTreatment(
    userId: string,
    leadId: string,
    expectedMode?: TreatmentMode,
    expectedActionId?: string,
  ) {
    await this.requireLeadAccess(userId, leadId);
    const released = await this.kanbanRepository.releaseLeadTreatment(
      leadId,
      userId,
      expectedMode,
      expectedActionId,
    );
    return released ? { treatment: null } : this.getTreatment(userId, leadId);
  }

  async requireTreatmentForAction(userId: string, leadId: string) {
    const snapshot = await this.requireLeadAccess(userId, leadId);
    const expiresAt = snapshot.treatment_expires_at
      ? new Date(snapshot.treatment_expires_at).getTime()
      : 0;
    if (
      snapshot.treatment_commercial_id !== userId ||
      expiresAt <= Date.now()
    ) {
      throw new ConflictException(
        'Démarrez le traitement de ce lead avant d’effectuer cette action.',
      );
    }
    return this.getTreatment(userId, leadId);
  }

  private async getTreatment(userId: string, leadId: string) {
    const snapshot =
      await this.kanbanRepository.getLeadTreatmentSnapshot(leadId);
    if (!snapshot) {
      throw new NotFoundException('Lead introuvable.');
    }
    const commercial = Array.isArray(snapshot.treatment_commercial)
      ? snapshot.treatment_commercial[0]
      : snapshot.treatment_commercial;
    return {
      treatment: snapshot.treatment_commercial_id
        ? {
            userId: snapshot.treatment_commercial_id,
            userName: commercial
              ? `${commercial.first_name} ${commercial.last_name}`.trim()
              : snapshot.treatment_commercial_id === userId
                ? 'Vous'
                : 'Un autre commercial',
            startedAt: snapshot.treatment_started_at,
            expiresAt: snapshot.treatment_expires_at,
            mode: snapshot.treatment_mode ?? 'manual',
            actionId: snapshot.treatment_action ?? undefined,
          }
        : null,
      version: snapshot.version,
    };
  }

  async requireLeadAccess(userId: string, leadId: string) {
    const snapshot =
      await this.kanbanRepository.getLeadTreatmentSnapshot(leadId);
    if (!snapshot) {
      throw new NotFoundException('Lead introuvable.');
    }
    await this.projectsService.requireAccessibleProject(
      userId,
      snapshot.project_id,
    );
    return snapshot;
  }

  private getLockConflictMessage(snapshot: {
    treatment_commercial: unknown;
  }): string {
    const relation = snapshot.treatment_commercial;
    const commercial = Array.isArray(relation) ? relation[0] : relation;
    if (
      commercial &&
      typeof commercial === 'object' &&
      'first_name' in commercial &&
      'last_name' in commercial
    ) {
      return `Ce lead est déjà traité par ${String(commercial.first_name)} ${String(commercial.last_name)}.`;
    }
    return 'Ce lead est déjà traité par un autre commercial.';
  }

  async setLeadPriority(idLead: string, priority: boolean) {
    const updatedLead = await this.kanbanRepository.setLeadPriority(
      idLead,
      priority,
    );

    if (!updatedLead) {
      throw new NotFoundException(
        `Le lead avec l'ID "${idLead}" n'existe pas.`,
      );
    }
  }

  async requireProjectAccess(userId: string, projectId: string) {
    await this.projectsService.requireAccessibleProject(userId, projectId);
  }
}
