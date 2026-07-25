import { StatutAppel } from '../../interactions/interactions.constants';
import { LeadStatus } from './lead-status.enum';
import { leadTargetsForCallOutcome } from './derivations/call-outcome.derivation';
import { isLegalLeadTransition } from './transitions/lead.transitions';
import {
  IllegalTransitionError,
  InvalidOutcomeChoiceError,
  MissingOutcomeChoiceError,
} from './state.errors';

// Valide qu'une transition de lead est autorisée. Lève IllegalTransitionError
// sinon. Point de validation unique, partagé par les transitions manuelles
// (kanban) et dérivées (interactions).
export function assertLeadTransition(from: LeadStatus, to: LeadStatus): void {
  if (!isLegalLeadTransition(from, to)) {
    throw new IllegalTransitionError('lead', from, to);
  }
}

// Résout le statut de lead cible à partir de l'issue d'un appel et, le cas
// échéant, du choix du commercial. Ne valide PAS contre l'état courant du lead
// (c'est le rôle de assertLeadTransition) : renvoie la cible voulue, ou null
// quand l'issue n'implique aucun changement de statut.
//
//   allowed = []      -> null            (nrp, non_attribué)
//   allowed = [x]     -> x               (déterministe ; choix toléré s'il est cohérent)
//   allowed = [x, y]  -> chosen ∈ allowed (choix obligatoire)
export function resolveLeadTarget(
  outcome: StatutAppel,
  chosen?: LeadStatus,
): LeadStatus | null {
  const allowed = leadTargetsForCallOutcome(outcome);

  if (allowed.length === 0) {
    if (chosen !== undefined) {
      throw new InvalidOutcomeChoiceError(outcome, chosen, allowed);
    }
    return null;
  }

  if (allowed.length === 1) {
    if (chosen !== undefined && chosen !== allowed[0]) {
      throw new InvalidOutcomeChoiceError(outcome, chosen, allowed);
    }
    return allowed[0];
  }

  if (chosen === undefined) {
    throw new MissingOutcomeChoiceError(outcome, allowed);
  }
  if (!allowed.includes(chosen)) {
    throw new InvalidOutcomeChoiceError(outcome, chosen, allowed);
  }
  return chosen;
}
