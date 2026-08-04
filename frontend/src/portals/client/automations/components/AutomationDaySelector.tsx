import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId } from "react";

import {
  clampDay,
  formatFullDay,
  isIsoDay,
  shiftDay,
  type IsoDay,
} from "../automationShowcase.dates";
import styles from "./AutomationDaySelector.module.css";

type AutomationDaySelectorProps = {
  value: IsoDay;
  /** Jour le plus ancien consultable. */
  earliest: IsoDay;
  /** Jour courant. Rien au-delà : une journée future n'a pas de données. */
  latest: IsoDay;
  onChange: (day: IsoDay) => void;
};

/**
 * Sélection de la journée affichée par la page.
 *
 * Le champ natif `type="date"` est délibéré : il apporte le calendrier, le
 * clavier, le format local et le bornage `min`/`max` sans dépendance, et suit
 * déjà le thème via le `color-scheme` posé dans `index.css`. Les deux flèches
 * couvrent le geste réel le plus fréquent, comparer deux jours consécutifs,
 * qu'un calendrier rend inutilement coûteux.
 */
export function AutomationDaySelector({
  value,
  earliest,
  latest,
  onChange,
}: AutomationDaySelectorProps) {
  const inputId = useId();

  // Les jours ISO se comparent comme des chaînes, aucune conversion nécessaire.
  const atEarliest = value <= earliest;
  const atLatest = value >= latest;

  const goTo = (day: IsoDay) => {
    const bounded = clampDay(day, earliest, latest);

    if (bounded !== value) onChange(bounded);
  };

  return (
    <div className={styles.selector}>
      <label className={styles.label} htmlFor={inputId}>
        Journée
      </label>

      <div className={styles.control}>
        <button
          type="button"
          className={styles.step}
          onClick={() => goTo(shiftDay(value, -1))}
          disabled={atEarliest}
          aria-label="Jour précédent"
        >
          <ChevronLeft size={15} strokeWidth={2} aria-hidden="true" />
        </button>

        <input
          id={inputId}
          type="date"
          className={styles.input}
          value={value}
          min={earliest}
          max={latest}
          title={formatFullDay(value)}
          onChange={(event) => {
            /*
             * Le champ rend une chaîne vide quand il est effacé, et une date
             * hors bornes reste saisissable au clavier dans plusieurs
             * navigateurs : les deux cas se rattrapent ici plutôt que de
             * remonter une journée inexistante à la source.
             */
            const next = event.target.value;

            if (isIsoDay(next)) goTo(next);
          }}
        />

        <button
          type="button"
          className={styles.step}
          onClick={() => goTo(shiftDay(value, 1))}
          disabled={atLatest}
          aria-label="Jour suivant"
        >
          <ChevronRight size={15} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        className={styles.today}
        onClick={() => goTo(latest)}
        disabled={atLatest}
      >
        Aujourd'hui
      </button>
    </div>
  );
}
