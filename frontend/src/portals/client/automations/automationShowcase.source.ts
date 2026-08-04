/**
 * Point d'accès unique aux automatisations du portail client.
 *
 * C'est le SEUL fichier à modifier le jour du branchement API : la forme de
 * retour imite volontairement celle de React Query, si bien que remplacer le
 * corps de ces hooks par un `useQuery` ne demandera de toucher aucun composant.
 * Le jour sélectionné deviendra alors un paramètre de requête et entrera dans
 * la clé de cache.
 *
 * Voir `shared/api/queryKeys.ts` (automations.list / automations.detail) et le
 * pattern de `entities/automation/api/automation.queries.ts`.
 */

import { useMemo } from "react";

import {
  buildShowcaseForDay,
  buildShowcasesForDay,
  SHOWCASE_HISTORY_DAYS,
  SHOWCASE_TIME_ZONE,
} from "./automationShowcase.data";
import { shiftDay, todayIn, type IsoDay } from "./automationShowcase.dates";
import type { AutomationShowcase } from "./automationShowcase.types";

export { SHOWCASE_HISTORY_DAYS, SHOWCASE_TIME_ZONE };

type ShowcaseDayRange = {
  /** Jour le plus ancien consultable. */
  earliest: IsoDay;
  /** Jour courant dans le fuseau du projet. Aucune journée future n'existe. */
  latest: IsoDay;
};

/**
 * Bornes de l'historique, calculées dans le fuseau du projet et non dans celui
 * du lecteur. Au branchement API, ces bornes viendront du serveur : les
 * composants n'ont donc pas à connaître la profondeur d'historique.
 */
export function useShowcaseDayRange(): ShowcaseDayRange {
  return useMemo(() => {
    const latest = todayIn(SHOWCASE_TIME_ZONE);

    return {
      earliest: shiftDay(latest, -(SHOWCASE_HISTORY_DAYS - 1)),
      latest,
    };
  }, []);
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

/** La liste reste sur la journée en cours : le filtre vit sur la page de détail. */
export function useAutomationShowcaseList(
  projectId: string | undefined,
): ShowcaseListResult {
  const data = useMemo(
    () =>
      projectId
        ? buildShowcasesForDay(todayIn(SHOWCASE_TIME_ZONE))
        : undefined,
    [projectId],
  );

  return { data, isLoading: false, error: null };
}

export function useAutomationShowcaseDetail(
  projectId: string | undefined,
  automationId: string | undefined,
  day: IsoDay,
): ShowcaseDetailResult {
  const data = useMemo(() => {
    if (!projectId || !automationId) return undefined;

    return buildShowcaseForDay(automationId, day);
  }, [projectId, automationId, day]);

  return { data, isLoading: false, error: null };
}
