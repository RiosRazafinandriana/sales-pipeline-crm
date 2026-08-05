import { flagCatchUpExecutions } from './automation-day.service';
import type { AutomationLogRow } from './automation-logs.repository';

/** Fabrique une suite d'exécutions à partir d'écarts en millisecondes. */
function logsFromGaps(gapsMs: number[]): AutomationLogRow[] {
  let instant = Date.parse('2026-07-01T14:01:25.000Z');

  return [0, ...gapsMs].map((gap) => {
    instant += gap;

    return {
      timestamp_utc: new Date(instant).toISOString(),
      status_code: 1,
      duration_ms: 5200,
      operations_consumed: 9,
    };
  });
}

describe('flagCatchUpExecutions', () => {
  it("ne signale rien sur un flux d'arrivées espacées", () => {
    // Le scénario temporise cinq secondes : c'est l'écart plancher normal.
    const logs = logsFromGaps([6_000, 120_000, 45_000]);

    expect(flagCatchUpExecutions(logs)).toEqual([false, false, false, false]);
  });

  it('signale une rafale, première exécution comprise', () => {
    // Reproduit le vidage de file du 1er juillet : des écarts très inférieurs
    // à la seconde, impossibles avec la temporisation du scénario.
    const logs = logsFromGaps([130, 140, 120]);

    expect(flagCatchUpExecutions(logs)).toEqual([true, true, true, true]);
  });

  it("n'emporte pas les exécutions normales qui encadrent la rafale", () => {
    const logs = logsFromGaps([90_000, 130, 140, 60_000]);

    expect(flagCatchUpExecutions(logs)).toEqual([
      false,
      true,
      true,
      true,
      false,
    ]);
  });

  it('laisse passer un écart juste au-dessus du seuil', () => {
    const logs = logsFromGaps([1_000]);

    expect(flagCatchUpExecutions(logs)).toEqual([false, false]);
  });

  it('accepte une journée vide ou une exécution unique', () => {
    expect(flagCatchUpExecutions([])).toEqual([]);
    expect(flagCatchUpExecutions(logsFromGaps([]))).toEqual([false]);
  });
});
