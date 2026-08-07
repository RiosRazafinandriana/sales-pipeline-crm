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
  responseContent?: string;
};

export type CommercialKanbanTransition = {
  column: LeadStatus;
  target: LeadStatus;
  transition: string;
  requiresQuote?: boolean;
};

function normalizeStatus(value: LeadStatus): LeadStatus {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") as LeadStatus;
}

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
  "devis_envoyé": {
    a_relancer: {
      column: "devis_envoyé",
      target: "a_relancer",
      transition: "devis_envoyé - a_relancer",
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
  a_relancer: {
    a_repondu: {
      column: "a_relancer",
      target: "a_repondu",
      transition: "a_relancer - a_repondu",
      requiresQuote: true,
    },
    perdu: {
      column: "a_relancer",
      target: "perdu",
      transition: "a_relancer - perdu",
      requiresQuote: true,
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
  return (
    TRANSITIONS[column]?.[target] ??
    TRANSITIONS[normalizeStatus(column)]?.[target] ??
    TRANSITIONS[column]?.[normalizeStatus(target)] ??
    TRANSITIONS[normalizeStatus(column)]?.[normalizeStatus(target)] ??
    null
  );
}

export function canApplyCommercialKanbanTransition(
  column: LeadStatus,
  target: LeadStatus,
): boolean {
  return Boolean(getCommercialKanbanTransition(column, target));
}

export function isValidKanbanEntityId(value?: string): value is string {
  return Boolean(
    value &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        value,
      ),
  );
}
