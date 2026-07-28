import { StatutAppel } from '../../interactions/interactions.constants';
import { LeadStatus } from './lead-status.enum';
import { leadTargetsForCallOutcome } from './derivations/call-outcome.derivation';
import { isLegalLeadTransition } from './transitions/lead.transitions';
import {
  IllegalTransitionError,
  InvalidOutcomeChoiceError,
  InvalidRecontactDateError,
  MissingOutcomeChoiceError,
  MissingRecontactDateError,
  UnexpectedRecontactDateError,
} from './state.errors';
import { StatutDevis } from 'src/devis/quotes/quote.constants';
import { leadTargetForQuoteStatus } from './derivations/quote.derivation';

export function assertLeadTransition(from: LeadStatus, to: LeadStatus): void {
  if (!isLegalLeadTransition(from, to)) {
    throw new IllegalTransitionError('lead', from, to);
  }
}

// Arbitrage commun à toutes les dérivations : 0 candidat = aucun changement,
// 1 = cible imposée, N = le choix de l'utilisateur tranche.
// `event` ne sert qu'à nommer la source dans les messages d'erreur.
function resolveTargetAmong(
  event: string,
  allowed: readonly LeadStatus[],
  chosen?: LeadStatus,
): LeadStatus | null {
  if (allowed.length === 0) {
    if (chosen !== undefined) {
      throw new InvalidOutcomeChoiceError(event, chosen, allowed);
    }
    return null;
  }

  if (allowed.length === 1) {
    if (chosen !== undefined && chosen !== allowed[0]) {
      throw new InvalidOutcomeChoiceError(event, chosen, allowed);
    }
    return allowed[0];
  }

  if (chosen === undefined) {
    throw new MissingOutcomeChoiceError(event, allowed);
  }

  if (!allowed.includes(chosen)) {
    throw new InvalidOutcomeChoiceError(event, chosen, allowed);
  }

  return chosen;
}

// Laisse passer l'état si elle existe dans les transitions autorisées et qu'il est correct
export function resolveLeadTarget(
  outcome: StatutAppel,
  chosen?: LeadStatus,
): LeadStatus | null {
  return resolveTargetAmong(outcome, leadTargetsForCallOutcome(outcome), chosen);
}

// Laisse passer la date si tout est cohérent (le lead est vraiment à recontacter, que l'appel n'est pas nrp, et que la date est correcte)
export function resolveRecontactDate(params: {
  target: LeadStatus | null;
  outcome?: StatutAppel;
  date?: string;
  now: Date;
}): string | null {
  const { target, outcome, date, now } = params;

  const expected =
    target === LeadStatus.A_RECONTACTER && outcome !== StatutAppel.NRP;

  if (!expected) {
    if (date !== undefined) {
      throw new UnexpectedRecontactDateError(
        outcome === StatutAppel.NRP
          ? 'l\'issue "nrp" fait basculer le lead automatiquement'
          : `la cible est "${target ?? 'inchangée'}"`,
      );
    }
    return null;
  }

  if (date === undefined) {
    throw new MissingRecontactDateError(
      outcome === undefined
        ? 'un passage manuel en "a_recontacter" doit fixer le moment du rappel'
        : 'le lead a demandé à être rappelé, le moment doit être précisé',
    );
  }

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= now.getTime()) {
    throw new InvalidRecontactDateError(date);
  }

  return date;
}

// Laisse passer le lead_statut choisi si celui-ci existe dans la matrice des transitions entre états des devis et états des leads
export function resolveLeadTargetFromQuote(
  status: StatutDevis,
  chosen?: LeadStatus,
): LeadStatus | null {
  return resolveTargetAmong(
    `devis "${status}"`,
    leadTargetForQuoteStatus(status),
    chosen,
  );
}

