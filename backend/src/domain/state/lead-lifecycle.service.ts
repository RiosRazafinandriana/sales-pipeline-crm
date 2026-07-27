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

// Orchestrateur applicatif : point d'entrée UNIQUE de toute mutation de statut
// de lead. Il compose la couche de règles pure (validation + dérivation), lit
// l'état courant, construit le plan d'écriture (mise à jour + trace d'audit
// `changement_statut`) et le confie au StateWriter en une seule opération.
@Injectable()
export class LeadLifecycleService {
  constructor(
    private readonly reader: LeadStateRepository,
    @Inject(STATE_WRITER) private readonly writer: StateWriter,
  ) {}

  // Transition manuelle (kanban). No-op si le lead est déjà au statut cible.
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

  // Appel enregistré : l'interaction `appel` est TOUJOURS tracée ; la transition
  // du lead est dérivée de l'issue (et, pour `a_repondu`, du choix du commercial)
  // puis appliquée si elle change réellement le statut — le tout dans un seul
  // plan d'écriture.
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

    // L'issue n'implique aucun changement de statut (nrp, non_attribué) :
    // seule l'interaction `appel` est insérée.
    if (target === null) {
      const result = await this.writer.apply({ interactions: [appel] });
      return { changed: false, ...result };
    }

    const current = await this.requireStatus(leadId);

    // Statut déjà à la cible : no-op de statut, mais l'appel reste tracé.
    if (current === target) {
      const result = await this.writer.apply({ interactions: [appel] });
      return { changed: false, ...result };
    }

    const plan = this.planTransition(leadId, current, target, actor, [appel]);
    const result = await this.writer.apply(plan);
    return { changed: true, ...result };
  }

  // Construit le plan : mise à jour du statut + interactions (l'éventuelle
  // interaction causale préfixée, puis la trace d'audit). Valide la transition
  // avant de composer le plan.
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

  // Trace d'audit uniforme de tout changement de statut, quelle qu'en soit la
  // cause (kanban, appel, plus tard devis...).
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
    };
  }

  private async requireStatus(leadId: string): Promise<LeadStatus> {
    const current = await this.reader.getStatus(leadId);
    if (current === null) {
      throw new NotFoundException(`Le lead "${leadId}" n'existe pas.`);
    }
    return current;
  }

  // Exécute une règle de la couche pure et traduit ses erreurs métier en
  // exceptions HTTP à la frontière applicative.
  private mapRules<T>(fn: () => T): T {
    try {
      return fn();
    } catch (err) {
      rethrowAsHttp(err);
    }
  }
}
