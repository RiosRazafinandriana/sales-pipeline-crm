import { env } from "@/app/config/env";

export const COMMERCIAL_API_PREFIX = "/api/commercial";

export const commercialApiConfig = {
  baseUrl: env.apiUrl,
  kanbanLeadsPath: `${COMMERCIAL_API_PREFIX}/kanban/leads`,
  kanbanTransitionPath: (column: string, transition: string) =>
    `${COMMERCIAL_API_PREFIX}/kanban/lead/${column}/${encodeURIComponent(transition)}`,
  leadPriorityPath: (leadId: string) =>
    `${COMMERCIAL_API_PREFIX}/kanban/leads/${leadId}/priority`,
  realtimeEventsPath: `${COMMERCIAL_API_PREFIX}/kanban/events`,
  treatmentPath: (leadId: string) =>
    `${COMMERCIAL_API_PREFIX}/kanban/leads/${leadId}/treatment`,
  treatmentHeartbeatPath: (leadId: string) =>
    `${COMMERCIAL_API_PREFIX}/kanban/leads/${leadId}/treatment/heartbeat`,
  interactionsPath: `${COMMERCIAL_API_PREFIX}/interactions`,
  commentsByLeadPath: (leadId: string) =>
    `${COMMERCIAL_API_PREFIX}/interactions/commentaires/${leadId}`,
};

export type CommercialApiConfig = typeof commercialApiConfig;
