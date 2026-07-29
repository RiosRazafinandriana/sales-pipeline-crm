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
  StatutAppel,
} from '../../interactions/interactions.constants';
import { StatutDevis } from '../../devis/quotes/quote.constants';
import { InteractionRow } from '../../interactions/interactions.repository';
import { LeadStatus } from './lead-status.enum';
import { LeadStateRepository } from './lead-state.repository';
import { rethrowAsHttp } from './state-http.mapper';
import {
  assertLeadTransition,
  resolveLeadTarget,
  resolveLeadTargetFromQuote,
  resolveRecontactDate,
} from './state.rules';
import { STATE_WRITER } from './state-writer';
import type { StateWritePlan, StateWriter } from './state-writer';

export interface LeadLifecycleResult {
  changed: boolean;
  rescheduled: boolean;
  lead: Record<string, unknown> | null;
  interactions: Record<string, unknown>[];
}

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
    recontactDate?: string,
  ): Promise<LeadLifecycleResult> {
    const date = this.mapRules(() =>
      resolveRecontactDate({ target, date: recontactDate, now: new Date() }),
    );

    const current = await this.requireStatus(leadId);

    if (date !== null && !(await this.reader.hasAppel(leadId))) {
      throw new UnprocessableEntityException(
        `Le lead "${leadId}" n'a jamais été appelé : impossible de programmer un rappel.`,
      );
    }

    return this.applyPlan({ leadId, current, target, actor, date });
  }

  async recordCallOutcome(params: {
    leadId: string;
    appel: InteractionRow;
    outcome: StatutAppel;
    chosenLeadStatus?: LeadStatus;
    recontactDate?: string;
    actor: AuthenticatedUser;
  }): Promise<LeadLifecycleResult> {
    const { leadId, appel, outcome, chosenLeadStatus, recontactDate, actor } =
      params;

    const target = this.mapRules(() =>
      resolveLeadTarget(outcome, chosenLeadStatus),
    );

    const date = this.mapRules(() =>
      resolveRecontactDate({
        target,
        outcome,
        date: recontactDate,
        now: new Date(),
      }),
    );

    if (target === null) {
      const result = await this.writer.apply({ interactions: [appel] });
      return { changed: false, rescheduled: false, ...result };
    }

    const current = await this.requireStatus(leadId);

    return this.applyPlan({
      leadId,
      current,
      target,
      actor,
      date,
      prepend: [appel],
    });
  }

  // Point d'entrée 3 : changement de statut du lead induit par le statut d'un devis
  // La cible vient de la dérivation devis ; aucune échéance de rappel n'est posée ici
  async recordQuoteStatus(params: {
    leadId: string;
    quoteStatus: StatutDevis;
    actor: AuthenticatedUser;
    chosenLeadStatus?: LeadStatus;
  }): Promise<LeadLifecycleResult> {
    const { leadId, quoteStatus, actor, chosenLeadStatus } = params;

    const target = this.mapRules(() =>
      resolveLeadTargetFromQuote(quoteStatus, chosenLeadStatus),
    );

    if (target === null) {
      return {
        changed: false,
        rescheduled: false,
        lead: null,
        interactions: [],
      };
    }

    const current = await this.requireStatus(leadId);

    return this.applyPlan({ leadId, current, target, actor, date: null });
  }

  // le COEUR du réacteur, prépare la mise à jour de l'état du lead et l'insertion des logs d'interactions qui lui sont rattachés selon le cas du statut du lead
  // utilise la fonction .rpc() pour finaliser la transaction
  private async applyPlan(params: {
    leadId: string;
    current: LeadStatus;
    target: LeadStatus;
    actor: AuthenticatedUser;
    date: string | null;
    prepend?: InteractionRow[];
  }): Promise<LeadLifecycleResult> {
    const { leadId, current, target, actor, date, prepend = [] } = params;

    const statusChange = current !== target;
    if (statusChange) {
      this.mapRules(() => assertLeadTransition(current, target));
    }

    const interactions: InteractionRow[] = [
      ...prepend,
      ...(statusChange ? [this.auditRow(leadId, current, target, actor)] : []),
      ...(date !== null ? [this.rappelRow(leadId, date, actor)] : []),
    ];

    if (!statusChange && interactions.length === 0) {
      return {
        changed: false,
        rescheduled: false,
        lead: null,
        interactions: [],
      };
    }

    const plan: StateWritePlan = {
      leadUpdate: statusChange ? { leadId, newStatus: target } : undefined,
      interactions,
    };

    const result = await this.writer.apply(plan);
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
