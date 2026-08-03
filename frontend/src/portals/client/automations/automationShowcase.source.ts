/**
 * Point d'accès unique aux automatisations du portail client.
 *
 * C'est le SEUL fichier à modifier le jour du branchement API : la forme de
 * retour imite volontairement celle de React Query, si bien que remplacer le
 * corps de ces hooks par un `useQuery` ne demandera de toucher aucun composant.
 *
 * Voir `shared/api/queryKeys.ts` (automations.list / automations.detail) et le
 * pattern de `entities/automation/api/automation.queries.ts`.
 */

import { useMemo } from "react";

import { AUTOMATION_SHOWCASES, DEMO_DATE } from "./automationShowcase.data";
import type { AutomationShowcase } from "./automationShowcase.types";

/**
 * TODO: supprimer au branchement API, qui renverra déjà la journée en cours.
 *
 * Les données de démonstration sont figées au `DEMO_DATE` pour rester du JSON
 * pur. On y substitue la date du jour en conservant l'heure et l'offset, sans
 * quoi la frise annoncerait « aujourd'hui » en affichant une journée de 2026.
 */
function rebaseOnToday(showcase: AutomationShowcase): AutomationShowcase {
  const today = new Date();
  const isoDay = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  if (isoDay === DEMO_DATE) return showcase;

  const swap = (value: string) => value.replace(DEMO_DATE, isoDay);
  const { day, batches } = showcase.pipelineInsights;

  return {
    ...showcase,
    pipelineInsights: {
      ...showcase.pipelineInsights,
      day: {
        ...day,
        date: isoDay,
        startsAt: swap(day.startsAt),
        endsAt: swap(day.endsAt),
      },
      batches: batches.map((item) => ({
        ...item,
        receivedAt: swap(item.receivedAt),
      })),
    },
  };
}

type ShowcaseListResult = {
  data: AutomationShowcase[] | undefined;
  isLoading: boolean;
  error: unknown;
};

type ShowcaseDetailResult = {
  data: AutomationShowcase | undefined;
  isLoading: boolean;
  error: unknown;
};

export function useAutomationShowcaseList(
  projectId: string | undefined,
): ShowcaseListResult {
  const data = useMemo(
    () => (projectId ? AUTOMATION_SHOWCASES.map(rebaseOnToday) : undefined),
    [projectId],
  );

  return { data, isLoading: false, error: null };
}

export function useAutomationShowcaseDetail(
  projectId: string | undefined,
  automationId: string | undefined,
): ShowcaseDetailResult {
  const data = useMemo(() => {
    if (!projectId || !automationId) return undefined;

    const match = AUTOMATION_SHOWCASES.find((item) => item.id === automationId);

    return match ? rebaseOnToday(match) : undefined;
  }, [projectId, automationId]);

  return { data, isLoading: false, error: null };
}
