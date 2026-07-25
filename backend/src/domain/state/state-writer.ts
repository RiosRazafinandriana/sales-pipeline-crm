import { InteractionRow } from '../../interactions/interactions.repository';
import { LeadStatus } from './lead-status.enum';

// Jeton d'injection de l'écrivain d'état (interface -> implémentation concrète).
export const STATE_WRITER = 'STATE_WRITER';

// Plan d'écriture d'une opération de synchronisation d'état : une mise à jour
// optionnelle du statut du lead + les interactions à insérer (l'interaction
// causale — ex. l'appel — et/ou la trace d'audit `changement_statut`).
export interface StateWritePlan {
  leadUpdate?: { leadId: string; newStatus: LeadStatus };
  interactions: InteractionRow[];
}

export interface StateWriteResult {
  lead: Record<string, unknown> | null;
  interactions: Record<string, unknown>[];
}

// Point d'écriture UNIQUE de l'état. En Phase 2 l'implémentation est séquentielle
// (best-effort, non atomique) ; en Phase 4 elle sera remplacée par un exécuteur
// transactionnel `.rpc()` derrière cette même interface — l'orchestrateur reste
// inchangé.
export interface StateWriter {
  apply(plan: StateWritePlan): Promise<StateWriteResult>;
}
