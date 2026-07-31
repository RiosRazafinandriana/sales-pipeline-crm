import apiClient from "@/shared/api/apiClient"; // ⚠️ adapte le chemin si besoin
import type {
  CommercialLead,
  LeadPriority,
  LeadStage,
  LeadStatus,
} from "./commercialDashboard.types";
import { resolveStage } from "./commercialDashboard.constants";

/**
 * Forme RÉELLE observée pour un item de
 * GET /api/commercial/kanban/leads?projectId=...&statuses=<un_statut>
 * (capturée depuis la réponse pour le statut "a_contacter").
 */
export interface ApiKanbanLead {
  id: string;
  project_id: string;
  source: string;
  full_name: string;
  phone: string;
  email: string;
  created_at: string;
  lead_status: string; // "nouveau", "intéressé", "devis_envoyé", "a_relancer", "a_repondu", "en_attente_reponse"
  qualification_lead?: "chaud" | "tiede" | "froid" | string;
  scoring?: number;
  est_priorite?: boolean;
  is_email_bienvenue_sent?: boolean;
  custom_fields_value?: Record<string, string | number | boolean | null>;
  devis?: ApiKanbanQuote[] | ApiKanbanQuote | null;
}

interface ApiKanbanQuote {
  id: string;
  devis_number: string;
  devis_status: string;
  amount_ttc?: number | string | null;
  devise?: string | null;
  pdf_url?: string | null;
  created_at: string;
}

/** Enveloppe réelle : { success, data: { leads: [...] } } */
interface ApiKanbanLeadsResponse {
  success: boolean;
  data: {
    leads: ApiKanbanLead[];
  };
}

/**
 * qualification_lead (chaud/tiède/froid) -> label de priorité affiché
 * dans l'UI (`priority`). Le flag `isPriority` (mise en avant / étoile),
 * lui, vient directement de la colonne `est_priorite`.
 */
const QUALIFICATION_TO_PRIORITY: Record<string, LeadPriority> = {
  chaud: "Haute",
  tiede: "Moyenne",
  froid: "Basse",
};

/**
 * Construit une description lisible à partir des `custom_fields_value`
 * (nb_personnes, depart_prevue, duree_du_sejour...). Ces clés sont propres
 * à ce projet ; adapte si d'autres projets ont des custom fields différents.
 */
function buildDescription(raw: ApiKanbanLead): string {
  const customFields = raw.custom_fields_value ?? {};
  const parts: string[] = [];

  if (customFields.nb_personnes) {
    parts.push(`${customFields.nb_personnes} personne(s)`);
  }
  if (customFields.duree_du_sejour) {
    parts.push(`séjour de ${customFields.duree_du_sejour} jours`);
  }
  if (customFields.depart_prevue) {
    parts.push(
      `départ prévu : ${String(customFields.depart_prevue).replace("_", "-")} mois`,
    );
  }

  return parts.length > 0
    ? parts.join(" · ")
    : "Aucune information complémentaire.";
}

/**
 * Convertit un lead brut de l'API vers le type `CommercialLead` utilisé par
 * l'UI (Kanban, LeadCard, modale de détail...).
 *
 * `forcedStage` : chaque requête ne portant que sur un seul statut connu à
 * l'avance, on impose ce stage plutôt que de dépendre de `lead_status`
 * (qui reste néanmoins utilisé comme filet de sécurité si absent).
 *
 * ⚠️ Champs absents de cette API (pas dans le payload observé), donc mis à
 * une valeur par défaut car non fournis par le backend pour l'instant :
 * `country`, `countryCode`, `action`, `owner`, `callCount`, `messageCount`,
 * `appointmentAt`, `hasCallSummary`, `hasCallRecording`, `comments`,
 * `treatment`, `overdue`, `dueToday`, `noRecentActivity`.
 * Si le backend les ajoute plus tard, il suffit de les lire ici.
 */
export function mapApiLeadToCommercialLead(
  raw: ApiKanbanLead,
  forcedStage?: LeadStage,
): CommercialLead {
  const stage = forcedStage ?? resolveStage(raw.lead_status) ?? "to-contact";
  const priority: LeadPriority =
    QUALIFICATION_TO_PRIORITY[raw.qualification_lead ?? ""] ?? "Basse";
  const quoteRows = raw.devis
    ? Array.isArray(raw.devis)
      ? raw.devis
      : [raw.devis]
    : [];
  const latestQuote = quoteRows
    .sort(
      (left, right) =>
        new Date(right.created_at).getTime() -
        new Date(left.created_at).getTime(),
    )[0];
  const leadStatus = raw.lead_status as LeadStatus;

  return {
    id: raw.id,
    leadStatus,
    company: raw.full_name || "Contact sans nom",
    email: raw.email ?? "",
    phone: raw.phone ?? "",
    country: "",
    countryCode: "",
    source: raw.source || "Inconnue",
    action: "",
    score: raw.scoring ?? 0,
    priority,
    owner: "Non assigné",
    stage,
    createdAt: raw.created_at ?? new Date().toISOString(),
    description: buildDescription(raw),
    callCount: 0,
    messageCount: 0,
    appointmentAt: undefined,
    hasCallSummary: false,
    hasCallRecording: false,
    isPriority: raw.est_priorite ?? false,
    comments: [],
    treatment: undefined,
    responseLabel: undefined,
    overdue: undefined,
    dueToday: undefined,
    noRecentActivity: undefined,
    quote: latestQuote
      ? {
          id: latestQuote.id,
          number: latestQuote.devis_number,
          status: latestQuote.devis_status,
          amountTtc:
            latestQuote.amount_ttc == null
              ? undefined
              : Number(latestQuote.amount_ttc),
          currency: latestQuote.devise ?? "EUR",
          documentUrl: latestQuote.pdf_url ?? "",
          fileName: `devis-${latestQuote.devis_number}.pdf`,
          createdAt: latestQuote.created_at,
        }
      : undefined,
    customFields: raw.custom_fields_value ?? {},
  };
}

export interface FetchKanbanLeadsByStatusParams {
  projectId: string;
  /** Une seule clé kanban à la fois (ex: "a_contacter"), l'endpoint n'en accepte qu'une. */
  status: string;
}

export async function fetchCommercialKanbanLeadsByStatus({
  projectId,
  status,
}: FetchKanbanLeadsByStatusParams): Promise<CommercialLead[]> {
  const { data } = await apiClient.get<ApiKanbanLeadsResponse>(
    "/api/commercial/kanban/leads",
    {
      params: {
        projectId,
        statuses: status,
      },
    },
  );

  const rawLeads = data?.data?.leads ?? [];

  // Le stage vient de la clé demandée (status), pas d'un champ de la réponse.
  const forcedStage = resolveStage(status);

  return rawLeads.map((raw) => mapApiLeadToCommercialLead(raw, forcedStage));
}

// interface UpdateLeadStatusDto {
//   leadId: string;
//   status: string;
// }

interface UpdateLeadStatusResponse {
  success: boolean;
  message: string;
}

// Fonction pour exécuter la requête PUT
export async function updateUser(
  leadId: string,
  status: string,
  recontactDate?: string,
): Promise<UpdateLeadStatusResponse> {
  const response = await apiClient.patch<UpdateLeadStatusResponse>(
    `/api/commercial/kanban/lead/${leadId}`,
    { newStatus: status, recontactDate },
  );

  return response.data;
}

interface addCommentaireResponse {
  success: boolean;
}

export async function addCommentaire(
  leadId: string,
  contenu: string,
): Promise<addCommentaireResponse> {
  const response = await apiClient.post<addCommentaireResponse>(
    `/api/commercial/interactions`,
    {
      type: "commentaire",
      contenu,
      qualifiedLeadId: leadId,
    },
  );
  return response.data;
}

export interface CommercialAccount {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  created_at: string;
}

export interface Commentaire {
  id: string;
  qualified_lead_id: string;
  commercial_id?: string | null;
  type: string;
  canal?: string | null;
  auteur_type: string;
  contenu?: string | null;
  created_at: string;
  commercial_accounts?: CommercialAccount | null;
}

export interface GetCommentairesResponse {
  success: boolean;
  data: Commentaire[];
}

export interface GetCommentairesByLeadResponse {
  success: boolean;
  data: Commentaire[];
}

export async function getCommentairesByLead(
  leadId: string,
): Promise<GetCommentairesByLeadResponse> {
  const response = await apiClient.get<GetCommentairesByLeadResponse>(
    `/api/commercial/interactions/commentaires/${leadId}`,
  );
  return response.data;
}

export interface SetPriorityResponse {
  success: boolean;
}

export async function setLeadPriority(
  idLead: string,
  priority: boolean,
): Promise<SetPriorityResponse> {
  const response = await apiClient.patch<SetPriorityResponse>(
    `/api/commercial/kanban/leads/${idLead}/priority`,
    { priority },
  );
  return response.data;
}

export type CallOutcome = "a_repondu" | "nrp" | "non_attribué";

export interface RecordCallOutcomeInput {
  leadId: string;
  outcome: CallOutcome;
  content?: string;
  durationSeconds?: number;
  resultingLeadStatus?: LeadStatus;
  recontactDate?: string;
}

export async function recordCallOutcome({
  leadId,
  outcome,
  content,
  durationSeconds = 0,
  resultingLeadStatus,
  recontactDate,
}: RecordCallOutcomeInput): Promise<void> {
  await apiClient.post("/api/commercial/interactions", {
    type: "appel",
    qualifiedLeadId: leadId,
    dureeAppel: durationSeconds,
    statutCommunication: outcome,
    contenu: content,
    resultingLeadStatus,
    recontactDate,
  });
}
