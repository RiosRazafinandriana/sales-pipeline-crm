import apiClient from "@/shared/api/apiClient";
import { getLeadCallRecordings } from "@/features/calling/callRecording.api";
import type {
  CommercialLead,
  LeadInteraction,
  LeadInteractionCounts,
  LeadPriority,
  LeadStatus,
} from "./commercialDashboard.types";
import { commercialApiConfig } from "./commercialApiConfig";
import type { TransitionCommunicationStatus } from "./commercialKanbanTransitions";

export interface ApiKanbanLead {
  id: string;
  project_id: string;
  source: string;
  full_name: string;
  phone: string;
  email: string;
  created_at: string;
  lead_status: string;
  version?: number;
  treatment_commercial_id?: string | null;
  treatment_started_at?: string | null;
  treatment_expires_at?: string | null;
  treatment_mode?: "manual" | "action" | null;
  treatment_action?: string | null;
  treatment_commercial?:
    | {
        id: string;
        first_name: string;
        last_name: string;
      }
    | Array<{
        id: string;
        first_name: string;
        last_name: string;
      }>
    | null;
  qualification_lead?: "chaud" | "tiede" | "froid" | string;
  scoring?: number;
  est_priorite?: boolean;
  is_email_bienvenue_sent?: boolean;
  custom_fields_value?: Record<string, string | number | boolean | null>;
  devis?: ApiKanbanQuote[] | ApiKanbanQuote | null;
  interactions?: ApiLeadInteraction[] | null;
}

export interface ApiInteractionCommercial {
  id: string;
  first_name: string;
  last_name: string;
}

export interface ApiLeadInteraction {
  id: string;
  qualified_lead_id?: string;
  commercial_id?: string | null;
  appointment_id?: string | null;
  devis_id?: string | null;
  type: string;
  canal?: string | null;
  auteur_type: string;
  contenu?: string | null;
  date_planifiee?: string | null;
  duree_appel?: number | null;
  statut_communication?: string | null;
  created_at?: string | null;
  commercial_accounts?: ApiInteractionCommercial | null;
}

interface ApiKanbanQuote {
  id: string;
  devis_number: string;
  devis_status: string;
  amount_ttc?: number | string | null;
  paid_amount?: number | string | null;
  payment_status?: "unpaid" | "partial" | "paid" | null;
  last_payment_at?: string | null;
  devise?: string | null;
  pdf_url?: string | null;
  public_url?: string | null;
  created_at: string;
}

interface ApiKanbanLeadsResponse {
  success: boolean;
  data: {
    leads: ApiKanbanLead[];
  };
}

const QUALIFICATION_TO_PRIORITY: Record<string, LeadPriority> = {
  chaud: "Haute",
  tiede: "Moyenne",
  froid: "Basse",
};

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

export function mapApiLeadToCommercialLead(
  raw: ApiKanbanLead,
): CommercialLead {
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
  const interactions = mapApiLeadInteractions(raw.interactions ?? []);
  const latestReminder = interactions.find(
    (interaction) => interaction.type === "rappel" && interaction.plannedAt,
  );
  const latestAppointment = interactions.find(
    (interaction) =>
      interaction.plannedAt &&
      !["annulé", "effectué", "absent"].includes(
        interaction.communicationStatus ?? "",
      ) &&
      ["rdv", "rdv_closing", "rdv_découverte", "rdv_decouverte"].includes(
        interaction.type,
      ),
  );
  const treatmentCommercial = Array.isArray(raw.treatment_commercial)
    ? raw.treatment_commercial[0]
    : raw.treatment_commercial;
  const treatmentIsActive = Boolean(
    raw.treatment_commercial_id &&
      raw.treatment_expires_at &&
      new Date(raw.treatment_expires_at).getTime() > Date.now(),
  );

  return {
    id: raw.id,
    version: raw.version ?? 1,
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
    createdAt: raw.created_at ?? new Date().toISOString(),
    description: buildDescription(raw),
    callCount: interactions.filter((interaction) => interaction.type === "appel").length,
    messageCount: interactions.filter((interaction) => interaction.type === "message").length,
    appointmentAt: latestAppointment?.plannedAt,
    reminderAt: latestReminder?.plannedAt,
    hasCallSummary: interactions.some(
      (interaction) => interaction.type === "appel" && Boolean(interaction.content),
    ),
    hasCallRecording: false,
    isPriority: raw.est_priorite ?? false,
    comments: [],
    interactions,
    treatment: treatmentIsActive
      ? {
          userId: raw.treatment_commercial_id as string,
          userName: treatmentCommercial
            ? `${treatmentCommercial.first_name} ${treatmentCommercial.last_name}`.trim()
            : "Un commercial",
          startedAt: raw.treatment_started_at ?? raw.created_at,
          expiresAt: raw.treatment_expires_at as string,
          mode: raw.treatment_mode ?? "manual",
          actionId: raw.treatment_action ?? undefined,
        }
      : undefined,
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
          paidAmount:
            latestQuote.paid_amount == null
              ? 0
              : Number(latestQuote.paid_amount),
          paymentStatus: latestQuote.payment_status ?? "unpaid",
          lastPaymentAt: latestQuote.last_payment_at ?? undefined,
          currency: latestQuote.devise ?? "EUR",
          documentUrl: latestQuote.pdf_url ?? "",
          fileName: `devis-${latestQuote.devis_number}.pdf`,
          createdAt: latestQuote.created_at,
          publicUrl: latestQuote.public_url ?? undefined,
        }
      : undefined,
    customFields: raw.custom_fields_value ?? {},
  };
}

export function mapApiLeadInteraction(
  interaction: ApiLeadInteraction,
): LeadInteraction {
  const account = interaction.commercial_accounts;
  const authorName = account
    ? `${account.first_name ?? ""} ${account.last_name ?? ""}`.trim()
    : undefined;

  return {
    id: interaction.id,
    type: interaction.type.trim().toLocaleLowerCase("fr"),
    authorType: interaction.auteur_type,
    authorId: interaction.commercial_id ?? undefined,
    authorName: authorName || undefined,
    channel: interaction.canal ?? undefined,
    quoteId: interaction.devis_id ?? undefined,
    appointmentId: interaction.appointment_id ?? undefined,
    content: interaction.contenu ?? undefined,
    plannedAt: interaction.date_planifiee ?? undefined,
    durationSeconds: interaction.duree_appel ?? undefined,
    communicationStatus: interaction.statut_communication ?? undefined,
    createdAt:
      interaction.created_at ??
      interaction.date_planifiee ??
      "1970-01-01T00:00:00.000Z",
  };
}

function mapApiLeadInteractions(
  interactions: ApiLeadInteraction[],
): LeadInteraction[] {
  return interactions
    .map(mapApiLeadInteraction)
    .sort(
      (left, right) =>
        new Date(right.createdAt).getTime() -
        new Date(left.createdAt).getTime(),
    );
}

export async function fetchCommercialKanbanLeadsByStatus({
  projectId,
  status,
}: {
  projectId: string;
  status: string;
}): Promise<CommercialLead[]> {
  const { data } = await apiClient.get<ApiKanbanLeadsResponse>(
    commercialApiConfig.kanbanLeadsPath,
    {
      params: { projectId, statuses: status },
    },
  );

  const rawLeads = data?.data?.leads ?? [];
  return rawLeads.map((raw) => mapApiLeadToCommercialLead(raw));
}

export interface UpdateLeadStatusResponse {
  success: boolean;
  message: string;
}

const QUOTE_KANBAN_TRANSITIONS = new Set([
  "devis_a_envoyer - devis_envoyé",
  "devis_envoyé - a_relancer",
  "a_repondu - acquis",
  "a_repondu - devis_a_envoyer",
  "a_repondu - perdu",
  "a_relancer - perdu",
  "a_relancer - a_repondu",
]);

const CALL_KANBAN_TRANSITIONS = new Set([
  "en_qualification - devis_a_envoyer",
  "en_qualification - a_recontacter",
  "en_qualification - perdu",
  "a_recontacter - devis_a_envoyer",
  "a_recontacter - perdu",
]);

export async function applyCommercialKanbanTransition(input: {
  column: string;
  transition: string;
  leadId: string;
  commercialId: string;
  quoteId?: string;
  noteAppel?: string;
  noteRappel?: string;
  dureeAppel?: number;
  recontactDate?: string;
  statutCommunication?: TransitionCommunicationStatus;
  responseContent?: string;
}): Promise<UpdateLeadStatusResponse> {
  const body: Record<string, unknown> = {
    idLead: input.leadId,
    idCommercial: input.commercialId,
  };

  if (QUOTE_KANBAN_TRANSITIONS.has(input.transition) && input.quoteId) {
    body.idQuote = input.quoteId;
  }

  if (CALL_KANBAN_TRANSITIONS.has(input.transition)) {
    if (input.noteAppel) body.noteAppel = input.noteAppel;
    if (input.dureeAppel !== undefined) body.duree_appel = input.dureeAppel;
    if (input.statutCommunication) {
      body.statut_communication = input.statutCommunication;
    }
  }

  if (input.transition === "en_qualification - a_recontacter") {
    if (input.noteRappel) body.noteRappel = input.noteRappel;
    if (input.recontactDate) body.recontactDate = input.recontactDate;
  }

  if (input.transition.endsWith(" - a_repondu")) {
    body.contenu =
      input.responseContent ??
      "Réponse au devis enregistrée par le commercial.";
  }

  const response = await apiClient.patch<UpdateLeadStatusResponse>(
    commercialApiConfig.kanbanTransitionPath(input.column, input.transition),
    body,
  );
  return response.data;
}

export interface SetPriorityResponse {
  success: boolean;
}

export async function setCommercialLeadPriority(
  leadId: string,
  priority: boolean,
): Promise<SetPriorityResponse> {
  const response = await apiClient.patch<SetPriorityResponse>(
    commercialApiConfig.leadPriorityPath(leadId),
    { priority },
  );
  return response.data;
}

export type TreatmentResponse = {
  success: boolean;
  data: {
    treatment: {
      userId: string;
      userName: string;
      startedAt: string;
      expiresAt: string;
      mode: "manual" | "action";
      actionId?: string;
    } | null;
    version?: number;
  };
};

export async function acquireCommercialLeadTreatment(
  leadId: string,
  mode: "manual" | "action",
  actionId?: string,
): Promise<TreatmentResponse['data']> {
  const { data } = await apiClient.post<TreatmentResponse>(
    commercialApiConfig.treatmentPath(leadId),
    { mode, actionId },
  );
  return data.data;
}

export async function heartbeatCommercialLeadTreatment(
  leadId: string,
): Promise<TreatmentResponse['data']> {
  const { data } = await apiClient.patch<TreatmentResponse>(
    commercialApiConfig.treatmentHeartbeatPath(leadId),
  );
  return data.data;
}

export async function releaseCommercialLeadTreatment(
  leadId: string,
  expected?: { mode: "manual" | "action"; actionId?: string },
): Promise<TreatmentResponse['data']> {
  const { data } = await apiClient.delete<TreatmentResponse>(
    commercialApiConfig.treatmentPath(leadId),
    {
      params: expected,
    },
  );
  return data.data;
}

interface ApiLeadInteractionsResponse {
  success: boolean;
  data: {
    leadId: string;
    callCounts: LeadInteractionCounts;
    interactions: ApiLeadInteraction[];
  };
}

export interface CommercialLeadInteractions {
  leadId: string;
  callCounts: LeadInteractionCounts;
  interactions: LeadInteraction[];
}

export async function getCommercialLeadInteractions(
  leadId: string,
): Promise<CommercialLeadInteractions> {
  const [response, recordings] = await Promise.all([
    apiClient.get<ApiLeadInteractionsResponse>(commercialApiConfig.interactionsByLeadPath(leadId)),
    getLeadCallRecordings(leadId).catch(() => []),
  ]);
  const payload = response.data.data;
  const recordingByInteraction = new Map(
    recordings.filter((item) => item.interactionId).map((item) => [item.interactionId, item.playbackUrl]),
  );
  const interactions = mapApiLeadInteractions(payload.interactions ?? []).map((interaction) => ({
    ...interaction,
    recordingUrl: recordingByInteraction.get(interaction.id),
  }));

  return {
    leadId: payload.leadId,
    callCounts: payload.callCounts ?? { nrp: 0, messagerie: 0 },
    interactions,
  };
}

export async function addCommercialCommentaire(
  leadId: string,
  contenu: string,
): Promise<{ success: boolean }> {
  const response = await apiClient.post<{ success: boolean }>(
    commercialApiConfig.interactionsPath,
    {
      type: "commentaire",
      contenu,
      qualifiedLeadId: leadId,
    },
  );
  return response.data;
}

export type CallOutcome = "a_repondu" | "nrp" | "messagerie" | "non_attribué";

export interface RecordCallOutcomeInput {
  leadId: string;
  outcome: CallOutcome;
  content?: string;
  durationSeconds?: number;
  recontactDate?: string;
}

export async function recordCommercialCallOutcome({
  leadId,
  outcome,
  content,
  durationSeconds = 0,
  recontactDate,
}: RecordCallOutcomeInput): Promise<{ id: string }> {
  const { data } = await apiClient.post<{ success: boolean; data: { id: string } }>(commercialApiConfig.interactionsPath, {
    type: "appel",
    qualifiedLeadId: leadId,
    dureeAppel: durationSeconds,
    statutCommunication: outcome,
    contenu: content,
    recontactDate,
  });
  return data.data;
}

export async function recordCommercialReminder(input: {
  leadId: string;
  plannedAt: string;
  content?: string;
}): Promise<void> {
  await apiClient.post(commercialApiConfig.interactionsPath, {
    type: "rappel",
    qualifiedLeadId: input.leadId,
    datePlanifiee: input.plannedAt,
    contenu: input.content,
  });
}
