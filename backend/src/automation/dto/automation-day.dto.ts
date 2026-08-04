import { IsOptional, IsUUID, Matches } from 'class-validator';

export class GetAutomationsQueryDto {
  // Projet (tenant) dont on liste les automatisations.
  @IsUUID()
  projectId!: string;
}

export class GetAutomationDayQueryDto {
  // Projet (tenant) auquel le scénario doit appartenir.
  @IsUUID()
  projectId!: string;

  /**
   * Journée consultée, exprimée dans le fuseau du projet. Omise, la journée en
   * cours est renvoyée.
   */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Le paramètre "date" doit être au format AAAA-MM-JJ.',
  })
  date?: string;
}

/** Identité d'une automatisation, sans aucun chiffre. */
export type AutomationIdentityDto = {
  /** `scenario_id` Make, utilisé tel quel dans l'URL de détail. */
  scenarioId: string;
  name: string;
  description: string | null;
  status: 'active' | 'paused';
};

export type AutomationListDto = {
  /** Fuseau dans lequel les journées et les tranches sont exprimées. */
  timeZone: string;
  /** Journée la plus récente consultable, dans `timeZone`. */
  latestDay: string;
  /** Journée la plus ancienne consultable. */
  earliestDay: string;
  automations: AutomationIdentityDto[];
};

/**
 * Tranche de deux heures. `startHour` suffit à situer la tranche : sa durée est
 * constante et la grille va de minuit à minuit, douze tranches, toujours les
 * mêmes. Un libellé transporté divergerait du calcul au premier changement
 * d'heure.
 */
export type AutomationSlotDto = {
  startHour: number;
  executions: number;
  succeeded: number;
};

/**
 * Totaux de la journée.
 *
 * Des nombres, jamais des chaînes préformatées : le formatage français dépend
 * de l'affichage, pas de la source.
 */
export type AutomationDayTotalsDto = {
  executions: number;
  succeeded: number;
  failed: number;
  /** Pourcentage 0-100, une décimale. Vaut 0 sur une journée vide. */
  successRate: number;
  averageDurationMs: number;
  averageOperations: number;
};

export type AutomationDayDto = {
  scenarioId: string;
  name: string;
  description: string | null;
  status: 'active' | 'paused';
  day: {
    /** Journée représentée, « 2026-08-04 », exprimée dans `timeZone`. */
    date: string;
    timeZone: string;
  };
  totals: AutomationDayTotalsDto;
  /** Douze tranches, ordonnées de 00h à 22h, y compris les tranches vides. */
  slots: AutomationSlotDto[];
  /** Dernière exécution de la journée, ou `null` si aucune. */
  lastEntryAt: string | null;
  /**
   * Dernière synchronisation depuis Make, tous jours confondus. La collecte
   * étant horaire, les chiffres peuvent avoir jusqu'à une heure de retard.
   */
  syncedAt: string | null;
};
