import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/interfaces/jwt-payload.interface';
import {
  AuteurType,
  InteractionType,
  StatutAppel,
} from '../../interactions/interactions.constants';
import { InteractionRow } from '../../interactions/interactions.repository';
import { LeadStatus } from './lead-status.enum';
import { LeadStateRepository } from './lead-state.repository';
import { rethrowAsHttp } from './state-http.mapper';
import { assertLeadTransition, resolveLeadTarget } from './state.rules';
import { STATE_WRITER } from './state-writer';
import type { StateWritePlan, StateWriter } from './state-writer';

@Injectable()
export class LeadLifecycleService {
  constructor(
    private readonly reader: LeadStateRepository,
    @Inject(STATE_WRITER) private readonly writer: StateWriter,
  ) {}

  async changeLeadStatus(
    leadId: string,
    target: LeadStatus,
    actor: AuthenticatedUser,
  ) {
    const current = await this.requireStatus(leadId);

    if (current === target) {
      return { changed: false, lead: null, interactions: [] };
    }

    const plan = this.planTransition(leadId, current, target, actor, []);
    const result = await this.writer.apply(plan);
    return { changed: true, ...result };
  }

  async recordCallOutcome(params: {
    leadId: string;
    appel: InteractionRow;
    outcome: StatutAppel;
    chosenLeadStatus?: LeadStatus;
    actor: AuthenticatedUser;
  }) {
    const { leadId, appel, outcome, chosenLeadStatus, actor } = params;

    const target = this.mapRules(() =>
      resolveLeadTarget(outcome, chosenLeadStatus),
    );

    if (target === null) {
      const result = await this.writer.apply({ interactions: [appel] });
      return { changed: false, ...result };
    }

    const current = await this.requireStatus(leadId);

    if (current === target) {
      const result = await this.writer.apply({ interactions: [appel] });
      return { changed: false, ...result };
    }

    const plan = this.planTransition(leadId, current, target, actor, [appel]);
    const result = await this.writer.apply(plan);
    return { changed: true, ...result };
  }

  private planTransition(
    leadId: string,
    from: LeadStatus,
    to: LeadStatus,
    actor: AuthenticatedUser,
    prepend: InteractionRow[],
  ): StateWritePlan {
    this.mapRules(() => assertLeadTransition(from, to));

    return {
      leadUpdate: { leadId, newStatus: to },
      interactions: [...prepend, this.auditRow(leadId, from, to, actor)],
    };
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
