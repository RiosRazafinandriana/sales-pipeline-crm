import { StatutAppel } from '../../interactions/interactions.constants';
import { LeadStatus } from './lead-status.enum';
import { leadTargetsForCallOutcome } from './derivations/call-outcome.derivation';
import { isLegalLeadTransition } from './transitions/lead.transitions';
import {
  IllegalTransitionError,
  InvalidOutcomeChoiceError,
  MissingOutcomeChoiceError,
} from './state.errors';

export function assertLeadTransition(from: LeadStatus, to: LeadStatus): void {
  if (!isLegalLeadTransition(from, to)) {
    throw new IllegalTransitionError('lead', from, to);
  }
}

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
