import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import type { RangeValue } from "../model/automation.types";
import {
  getAutomationDay,
  getAutomationLogs,
  getAutomationSummary,
  getAutomations,
} from "./automation.api";

export function useAutomationLogs(
  projectId: string | undefined,
  range: RangeValue,
) {
  return useQuery({
    queryKey: projectId
      ? queryKeys.automations.logs(projectId, range)
      : ["automations", "logs", "disabled", range],
    queryFn: () => getAutomationLogs(projectId as string, range),
    enabled: Boolean(projectId),
  });
}

export function useAutomationSummary(
  projectId: string | undefined,
  range: RangeValue,
) {
  return useQuery({
    queryKey: projectId
      ? queryKeys.automations.summary(projectId, range)
      : ["automations", "summary", "disabled", range],
    queryFn: () => getAutomationSummary(projectId as string, range),
    enabled: Boolean(projectId),
  });
}

/** Automatisations du projet et bornes d'historique consultables. */
export function useAutomations(projectId: string | undefined) {
  return useQuery({
    queryKey: projectId
      ? queryKeys.automations.list(projectId)
      : ["automations", "list", "disabled"],
    queryFn: () => getAutomations(projectId as string),
    enabled: Boolean(projectId),
  });
}

/**
 * Activité d'une automatisation sur une journée. Le jour entre dans la clé de
 * cache : naviguer d'un jour à l'autre puis revenir sert le résultat déjà connu
 * plutôt que de refaire l'aller-retour.
 */
export function useAutomationDay(
  projectId: string | undefined,
  scenarioId: string | undefined,
  day: string | undefined,
) {
  const enabled = Boolean(projectId && scenarioId && day);

  return useQuery({
    queryKey:
      projectId && scenarioId
        ? queryKeys.automations.detail(projectId, scenarioId, day)
        : ["automations", "detail", "disabled"],
    queryFn: () =>
      getAutomationDay(projectId as string, scenarioId as string, day),
    enabled,
  });
}
