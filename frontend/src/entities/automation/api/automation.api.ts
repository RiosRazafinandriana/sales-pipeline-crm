import apiClient from "@/shared/api/apiClient";
import type {
  AutomationDayResponse,
  AutomationListResponse,
  AutomationMetricsResponse,
  AutomationSummaryResponse,
  RangeValue,
} from "../model/automation.types";

type Enveloppe<T> = { success: boolean; data: T };

export async function getAutomationLogs(
  projectId: string,
  range: RangeValue,
): Promise<AutomationMetricsResponse> {
  const response = await apiClient.get<AutomationMetricsResponse>(
    "/api/automation-metrics",
    {
      params: { projectId, range },
    },
  );

  return response.data;
}

export async function getAutomationSummary(
  projectId: string,
  range: RangeValue,
): Promise<AutomationSummaryResponse> {
  const response = await apiClient.get<AutomationSummaryResponse>(
    "/api/automation-metrics/summary",
    {
      params: { projectId, range },
    },
  );

  return response.data;
}

/** Automatisations du projet, avec les bornes d'historique consultables. */
export async function getAutomations(
  projectId: string,
): Promise<AutomationListResponse> {
  const response = await apiClient.get<Enveloppe<AutomationListResponse>>(
    "/api/automations",
    { params: { projectId } },
  );

  return response.data.data;
}

/**
 * Activité d'une automatisation sur une journée.
 * `date` omise, le serveur renvoie la journée en cours dans le fuseau du projet.
 */
export async function getAutomationDay(
  projectId: string,
  scenarioId: string,
  date?: string,
): Promise<AutomationDayResponse> {
  const response = await apiClient.get<Enveloppe<AutomationDayResponse>>(
    `/api/automations/${encodeURIComponent(scenarioId)}/day`,
    { params: { projectId, date } },
  );

  return response.data.data;
}
