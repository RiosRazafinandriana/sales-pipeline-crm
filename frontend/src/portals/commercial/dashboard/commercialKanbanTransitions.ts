import type { LeadStatus } from "./commercialDashboard.types";

export type TransitionCommunicationStatus =
  | "a_repondu"
  | "nrp"
  | "messagerie"
  | "non_attribué";

export type CommercialTransitionPayload = {
  quoteId?: string;
  noteAppel?: string;
  noteRappel?: string;
  dureeAppel?: number;
  recontactDate?: string;
  statutCommunication?: TransitionCommunicationStatus;
};

export type CommercialKanbanTransition = {
  column: LeadStatus;
  target: LeadStatus;
  transition: string;
  requiresQuote?: boolean;
};

const TRANSITIONS: Partial<
  Record<LeadStatus, Partial<Record<LeadStatus, CommercialKanbanTransition>>>
> = {
  nouveau: {
    en_qualification: {
      column: "nouveau",
      target: "en_qualification",
      transition: "nouveau - en_qualification",
    },
  },
  en_qualification: {
    devis_a_envoyer: {
      column: "en_qualification",
      target: "devis_a_envoyer",
      transition: "en_qualification - devis_a_envoyer",
    },
    a_recontacter: {
      column: "en_qualification",
      target: "a_recontacter",
      transition: "en_qualification - a_recontacter",
    },
    perdu: {
      column: "en_qualification",
      target: "perdu",
      transition: "en_qualification - perdu",
    },
  },
  devis_a_envoyer: {
    "devis_envoyé": {
      column: "devis_a_envoyer",
      target: "devis_envoyé",
      transition: "devis_a_envoyer - devis_envoyé",
      requiresQuote: true,
    },
  },
  a_recontacter: {
    devis_a_envoyer: {
      column: "a_recontacter",
      target: "devis_a_envoyer",
      transition: "a_recontacter - devis_a_envoyer",
    },
    perdu: {
      column: "a_recontacter",
      target: "perdu",
      transition: "a_recontacter - perdu",
    },
  },
  a_repondu: {
    acquis: {
      column: "a_repondu",
      target: "acquis",
      transition: "a_repondu - acquis",
      requiresQuote: true,
    },
    devis_a_envoyer: {
      column: "a_repondu",
      target: "devis_a_envoyer",
      transition: "a_repondu - devis_a_envoyer",
      requiresQuote: true,
    },
    perdu: {
      column: "a_repondu",
      target: "perdu",
      transition: "a_repondu - perdu",
      requiresQuote: true,
    },
  },
};

export function getCommercialKanbanTransition(
  column: LeadStatus,
  target: LeadStatus,
): CommercialKanbanTransition | null {
  return TRANSITIONS[column]?.[target] ?? null;
}

export function canApplyCommercialKanbanTransition(
  column: LeadStatus,
  target: LeadStatus,
): boolean {
  return Boolean(getCommercialKanbanTransition(column, target));
}
