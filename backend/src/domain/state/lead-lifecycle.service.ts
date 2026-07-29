import {
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/interfaces/jwt-payload.interface';
import {
  AuteurType,
  InteractionType,
} from '../../interactions/interactions.constants';
import { InteractionRow } from '../../interactions/interactions.repository';
import { LeadStatus } from './lead-status.enum';
import { LeadStateRepository } from './lead-state.repository';
import { rethrowAsHttp } from './state-http.mapper';
import { assertLeadTransition, resolveLeadEvent } from './lead-state.rules';
import type { LeadEvent } from './lead-state.rules';
import { STATE_WRITER } from './state-writer';
import type { StateWriter } from './state-writer';

export interface LeadLifecycleResult {
  changed: boolean;
  rescheduled: boolean;
  lead: Record<string, unknown> | null;
  interactions: Record<string, unknown>[];
}

const AUCUN_EFFET: LeadLifecycleResult = {
  changed: false,
  rescheduled: false,
  lead: null,
  interactions: [],
};

@Injectable()
export class LeadLifecycleService {
  constructor(
    private readonly reader: LeadStateRepository,
    @Inject(STATE_WRITER) private readonly writer: StateWriter,
  ) {}

  // Point d'entrée UNIQUE de toute mutation du statut d'un lead, quelle que
  // soit la source de l'événement (kanban, appel, devis). Les règles décident
  // de la cible et de l'échéance ; cette méthode se contente d'orchestrer les
  // lectures, de tracer l'audit et de confier le tout à une écriture atomique.
  async apply(params: {
    leadId: string;
    event: LeadEvent;
    actor: AuthenticatedUser;
    // Arbitrage de l'utilisateur quand l'événement laisse plusieurs cibles.
    chosenLeadStatus?: LeadStatus;
    recontactDate?: string;
    // Interactions apportées par l'événement lui-même (ex. la ligne `appel`),
    // insérées dans la même transaction que le changement de statut.
    interactions?: InteractionRow[];
  }): Promise<LeadLifecycleResult> {
    const {
      leadId,
      event,
      actor,
      chosenLeadStatus,
      recontactDate,
      interactions = [],
    } = params;

    const {
      target,
      recontactDate: date,
      requiresExistingCall,
    } = this.mapRules(() =>
      resolveLeadEvent({
        event,
        chosen: chosenLeadStatus,
        recontactDate,
        now: new Date(),
      }),
    );

    // Aucune cible : l'événement ne touche pas au statut. On écrit ce qu'il
    // apporte, et rien du tout s'il n'apporte rien — pas même une lecture.
    if (target === null) {
      if (interactions.length === 0) {
        return { ...AUCUN_EFFET };
      }
      const result = await this.writer.apply({ interactions });
      return { changed: false, rescheduled: false, ...result };
    }

    const current = await this.requireStatus(leadId);

    if (
      requiresExistingCall &&
      date !== null &&
      !(await this.reader.hasAppel(leadId))
    ) {
      throw new UnprocessableEntityException(
        `Le lead "${leadId}" n'a jamais été appelé : impossible de programmer un rappel.`,
      );
    }

    const statusChange = current !== target;
    if (statusChange) {
      this.mapRules(() => assertLeadTransition(current, target));
    }

    const rows: InteractionRow[] = [
      ...interactions,
      ...(statusChange ? [this.auditRow(leadId, current, target, actor)] : []),
      ...(date !== null ? [this.rappelRow(leadId, date, actor)] : []),
    ];

    if (!statusChange && rows.length === 0) {
      return { ...AUCUN_EFFET };
    }

    const result = await this.writer.apply({
      leadUpdate: statusChange ? { leadId, newStatus: target } : undefined,
      interactions: rows,
    });

    return { changed: statusChange, rescheduled: date !== null, ...result };
  }

  private auditRow(
    leadId: string,
    from: LeadStatus,
    to: LeadStatus,
    actor: AuthenticatedUser,
  ): InteractionRow {
    return {
      qualified_lead_id: leadId,
      commercial_id: actor.id,
      type: InteractionType.CHANGEMENT_STATUT,
      auteur_type: AuteurType.COMMERCIAL,
      canal: null,
      contenu: `${from} → ${to}`,
      duree_appel: null,
      statut_communication: null,
      recontact_date: null,
    };
  }

  private rappelRow(
    leadId: string,
    date: string,
    actor: AuthenticatedUser,
  ): InteractionRow {
    return {
      qualified_lead_id: leadId,
      commercial_id: actor.id,
      type: InteractionType.RAPPEL,
      auteur_type: AuteurType.COMMERCIAL,
      canal: null,
      contenu: null,
      duree_appel: null,
      statut_communication: null,
      recontact_date: date,
    };
  }

  private async requireStatus(leadId: string): Promise<LeadStatus> {
    const current = await this.reader.getStatus(leadId);
    if (current === null) {
      throw new NotFoundException(`Le lead "${leadId}" n'existe pas.`);
    }
    return current;
  }

  private mapRules<T>(fn: () => T): T {
    try {
      return fn();
    } catch (err) {
      rethrowAsHttp(err);
    }
  }
}
