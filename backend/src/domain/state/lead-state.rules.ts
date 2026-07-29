import { StatutAppel } from '../../interactions/interactions.constants';
import { StatutDevis } from '../../devis/quotes/quote.constants';
import { LeadStatus } from './lead-status.enum';
import {
  IllegalTransitionError,
  InvalidOutcomeChoiceError,
  InvalidRecontactDateError,
  MissingOutcomeChoiceError,
  MissingRecontactDateError,
  UnexpectedRecontactDateError,
} from './state.errors';

// =============================================================================
// Événements
// =============================================================================

// Tout ce qui peut faire bouger le statut d'un lead. Ajouter une source, c'est
// ajouter une variante ici et les lignes correspondantes dans LEAD_RULES.
export type LeadEvent =
  | { source: 'manuel'; target: LeadStatus }
  | { source: 'appel'; outcome: StatutAppel }
  | { source: 'devis'; status: StatutDevis };

// Clé de la règle associée à un événement. Les types littéraux gabarit forcent
// LEAD_RULES à couvrir toutes les issues d'appel et tous les statuts de devis :
// ajouter une valeur à StatutAppel ou StatutDevis casse la compilation tant
// qu'aucune règle n'est déclarée pour elle.
export type LeadEventKey =
  'manuel' | `appel:${StatutAppel}` | `devis:${StatutDevis}`;

export function leadEventKey(event: LeadEvent): LeadEventKey {
  switch (event.source) {
    case 'manuel':
      return 'manuel';
    case 'appel':
      return `appel:${event.outcome}`;
    case 'devis':
      return `devis:${event.status}`;
  }
}

// =============================================================================
// Règles : ce que chaque événement autorise
// =============================================================================

// Politique d'échéance de rappel portée par la règle :
//  - 'sur_a_recontacter' : une date est exigée si (et seulement si) la cible
//    résolue est `a_recontacter` ;
//  - 'interdite' : aucune date n'est acceptée, quelle que soit la cible.
type RecontactPolicy = 'sur_a_recontacter' | 'interdite';

export interface LeadRule {
  // Cibles admissibles : 0 = l'événement ne touche pas au statut du lead,
  // 1 = cible imposée, N = le choix de l'utilisateur tranche.
  readonly targets: readonly LeadStatus[];
  readonly recontact: RecontactPolicy;
  // Exige qu'un appel existe déjà avant de poser une échéance : on ne programme
  // pas un rappel pour quelqu'un qu'on n'a jamais tenté de joindre. Omis pour
  // les événements qui apportent eux-mêmes l'appel. La vérification demande une
  // lecture en base : cette couche l'exprime, l'orchestrateur l'exécute.
  readonly requiresExistingCall?: boolean;
}

const TOUS_LES_STATUTS: readonly LeadStatus[] = Object.values(LeadStatus);

export const LEAD_RULES: Readonly<Record<LeadEventKey, LeadRule>> = {
  // Geste manuel du kanban : n'importe quelle cible est plausible, c'est
  // LEAD_TRANSITIONS qui tranche sa légalité depuis le statut courant.
  manuel: {
    targets: TOUS_LES_STATUTS,
    recontact: 'sur_a_recontacter',
    requiresExistingCall: true,
  },

  // Le lead a décroché : il se qualifie, se perd, ou demande un rappel.
  'appel:a_repondu': {
    targets: [LeadStatus.INTERESSE, LeadStatus.PERDU, LeadStatus.A_RECONTACTER],
    recontact: 'sur_a_recontacter',
  },
  // Bascule automatique : personne n'a donné de moment, donc pas d'échéance.
  'appel:nrp': {
    targets: [LeadStatus.A_RECONTACTER],
    recontact: 'interdite',
  },
  'appel:non_attribué': { targets: [], recontact: 'interdite' },

  'devis:brouillon': {
    targets: [LeadStatus.DEVIS_A_ENVOYER],
    recontact: 'interdite',
  },
  'devis:envoyé': {
    targets: [LeadStatus.DEVIS_ENVOYE],
    recontact: 'interdite',
  },
  'devis:a_relancer': {
    targets: [LeadStatus.A_RELANCER],
    recontact: 'interdite',
  },
  // Statuts terminaux du devis pas encore câblés : le lead ne bouge pas tant
  // que les cibles acquis/perdu ne sont pas ouvertes dans les transitions.
  'devis:signé': { targets: [], recontact: 'interdite' },
  'devis:refusé': { targets: [], recontact: 'interdite' },
  'devis:payé': { targets: [], recontact: 'interdite' },
};

// =============================================================================
// Transitions légales entre statuts de lead
// =============================================================================

export const LEAD_TRANSITIONS: Readonly<
  Record<LeadStatus, readonly LeadStatus[]>
> = {
  [LeadStatus.NOUVEAU]: [
    LeadStatus.INTERESSE,
    LeadStatus.PERDU,
    LeadStatus.A_RECONTACTER,
  ],
  [LeadStatus.INTERESSE]: [LeadStatus.DEVIS_A_ENVOYER],
  [LeadStatus.A_RECONTACTER]: [LeadStatus.INTERESSE, LeadStatus.PERDU],

  [LeadStatus.DEVIS_A_ENVOYER]: [LeadStatus.DEVIS_ENVOYE],
  [LeadStatus.DEVIS_ENVOYE]: [LeadStatus.A_RELANCER],
  // Sorties de la relance encore fermées : elles s'ouvriront avec les
  // dérivations des statuts de devis `signé` et `refusé` (vers acquis/perdu).
  [LeadStatus.A_RELANCER]: [],
  [LeadStatus.ACQUIS]: [],

  // Flottant : ni entrée ni sortie tant que son rôle n'est pas tranché.
  [LeadStatus.A_REPONDU]: [],

  [LeadStatus.PERDU]: [],
};

export function isLegalLeadTransition(
  from: LeadStatus,
  to: LeadStatus,
): boolean {
  return LEAD_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertLeadTransition(from: LeadStatus, to: LeadStatus): void {
  if (!isLegalLeadTransition(from, to)) {
    throw new IllegalTransitionError('lead', from, to);
  }
}

// =============================================================================
// Résolution d'un événement
// =============================================================================

export interface ResolvedLeadEvent {
  // Statut visé, ou null si l'événement ne touche pas au statut du lead.
  target: LeadStatus | null;
  // Échéance de rappel à poser, ou null s'il n'y en a pas.
  recontactDate: string | null;
  // Précondition d'I/O que l'orchestrateur doit honorer avant d'écrire.
  requiresExistingCall: boolean;
}

// Seul point d'entrée de la couche de règles : à partir d'un événement et des
// choix de l'utilisateur, décide de la cible et de l'échéance, ou lève.
export function resolveLeadEvent(params: {
  event: LeadEvent;
  chosen?: LeadStatus;
  recontactDate?: string;
  now: Date;
}): ResolvedLeadEvent {
  const { event, recontactDate, now } = params;
  const key = leadEventKey(event);
  const rule = LEAD_RULES[key];

  // Pour un geste manuel, la cible EST la charge utile de l'événement : elle
  // joue le rôle du choix de l'utilisateur face aux cibles admissibles.
  const chosen = event.source === 'manuel' ? event.target : params.chosen;

  const target = resolveTarget(key, rule.targets, chosen);
  const date = resolveRecontactDate({
    key,
    rule,
    target,
    date: recontactDate,
    now,
  });

  return {
    target,
    recontactDate: date,
    requiresExistingCall: rule.requiresExistingCall ?? false,
  };
}

// Arbitrage commun à toutes les règles : 0 candidat = aucun changement,
// 1 = cible imposée, N = le choix de l'utilisateur tranche.
function resolveTarget(
  key: LeadEventKey,
  allowed: readonly LeadStatus[],
  chosen?: LeadStatus,
): LeadStatus | null {
  if (allowed.length === 0) {
    if (chosen !== undefined) {
      throw new InvalidOutcomeChoiceError(key, chosen, allowed);
    }
    return null;
  }

  if (allowed.length === 1) {
    if (chosen !== undefined && chosen !== allowed[0]) {
      throw new InvalidOutcomeChoiceError(key, chosen, allowed);
    }
    return allowed[0];
  }

  if (chosen === undefined) {
    throw new MissingOutcomeChoiceError(key, allowed);
  }

  if (!allowed.includes(chosen)) {
    throw new InvalidOutcomeChoiceError(key, chosen, allowed);
  }

  return chosen;
}

// Laisse passer la date si la règle en attend une, que la cible est bien
// `a_recontacter`, et que le moment est exploitable et à venir.
function resolveRecontactDate(params: {
  key: LeadEventKey;
  rule: LeadRule;
  target: LeadStatus | null;
  date?: string;
  now: Date;
}): string | null {
  const { key, rule, target, date, now } = params;

  const expected =
    rule.recontact === 'sur_a_recontacter' &&
    target === LeadStatus.A_RECONTACTER;

  if (!expected) {
    if (date !== undefined) {
      throw new UnexpectedRecontactDateError(
        rule.recontact === 'interdite'
          ? `l'événement "${key}" ne pose jamais d'échéance de rappel`
          : `la cible est "${target ?? 'inchangée'}"`,
      );
    }
    return null;
  }

  if (date === undefined) {
    throw new MissingRecontactDateError(
      key === 'manuel'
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
