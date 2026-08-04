/**
 * Point d'accès unique aux automatisations du portail client.
 *
 * Les composants ne connaissent que ces trois hooks : ils ignorent d'où
 * viennent les chiffres, ce qui a permis de remplacer la maquette par l'API
 * sans les toucher.
 *
 * Les chiffres viennent des logs Make, miroités dans `automation_logs` par une
 * synchronisation horaire. La page indique cette fréquence sans afficher une
 * heure de synchronisation calculée à partir de `created_at`.
 */

import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";

import { getAutomationDay } from "@/entities/automation/api/automation.api";
import {
  useAutomationDay,
  useAutomations,
} from "@/entities/automation/api/automation.queries";
import { queryKeys } from "@/shared/api/queryKeys";

import { assembleShowcase } from "./automationShowcase.assemble";
import { todayIn, type IsoDay } from "./automationShowcase.dates";
import type { AutomationShowcase } from "./automationShowcase.types";

/**
 * Fuseau de repli, le temps que la liste réponde. Le serveur fait autorité :
 * cette valeur ne sert qu'à nommer la journée avant la première réponse.
 */
export const SHOWCASE_TIME_ZONE = "Europe/Paris";

type ShowcaseDayRange = {
  /** Jour le plus ancien consultable. */
  earliest: IsoDay;
  /** Jour courant dans le fuseau du projet. Aucune journée future n'existe. */
  latest: IsoDay;
  /**
   * Vrai quand les bornes viennent du serveur.
   *
   * L'appelant en a besoin pour ne PAS borner une date avant de les connaître :
   * une date d'URL ramenée sur la plage de repli déclencherait une requête sur
   * la mauvaise journée, aussitôt suivie d'une seconde sur la bonne.
   */
  ready: boolean;
};

/**
 * Bornes de l'historique, calculées dans le fuseau du projet et non dans celui
 * du lecteur. Elles viennent du serveur : les composants n'ont donc pas à
 * connaître la profondeur d'historique.
 */
export function useShowcaseDayRange(
  projectId: string | undefined,
): ShowcaseDayRange {
  const { data } = useAutomations(projectId);

  return useMemo(() => {
    if (data) {
      return {
        earliest: data.earliestDay,
        latest: data.latestDay,
        ready: true,
      };
    }

    const today = todayIn(SHOWCASE_TIME_ZONE);

    return { earliest: today, latest: today, ready: false };
  }, [data]);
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
  const list = useAutomations(projectId);
  const automations = list.data?.automations;
  const day = list.data?.latestDay;

  /*
   * Une requête par automatisation, sous la MÊME clé que la page de détail :
   * ouvrir une carte depuis la liste sert alors le cache au lieu de refaire
   * l'aller-retour. Un endpoint agrégé rendrait la liste plus économe, mais
   * dupliquerait le calcul de journée pour un gain nul à cette échelle.
   */
  const days = useQueries({
    queries: (automations ?? []).map((automation) => ({
      queryKey: queryKeys.automations.detail(
        projectId as string,
        automation.scenarioId,
        day,
      ),
      queryFn: () =>
        getAutomationDay(projectId as string, automation.scenarioId, day),
      enabled: Boolean(projectId && day),
    })),
  });

  const isLoading = list.isLoading || days.some((query) => query.isLoading);
  const error = list.error ?? days.find((query) => query.error)?.error ?? null;

  const resolved = days
    .map((query) => query.data)
    .filter((value) => value !== undefined);

  /*
   * Tant qu'une journée manque, la liste reste indéterminée plutôt que de
   * s'afficher amputée d'une carte qui apparaîtrait ensuite. Le projet sans
   * aucune automatisation reste un cas légitime : un tableau vide, pas
   * `undefined`.
   */
  const data =
    automations && resolved.length === automations.length
      ? resolved.map(assembleShowcase)
      : undefined;

  return { data, isLoading, error };
}

export function useAutomationShowcaseDetail(
  projectId: string | undefined,
  automationId: string | undefined,
  day: IsoDay,
): ShowcaseDetailResult {
  const { data, isLoading, error } = useAutomationDay(
    projectId,
    automationId,
    day,
  );

  return {
    data: data ? assembleShowcase(data) : undefined,
    isLoading,
    error,
  };
}
