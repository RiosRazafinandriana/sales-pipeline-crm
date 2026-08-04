import {
  PROJECT_TIME_ZONE,
  projectDayBounds,
  projectHourOf,
  shiftDay,
} from './project-day.helper';

describe('projectDayBounds', () => {
  it("cadre une journée d'heure d'été sur minuit à Paris", () => {
    const { startUtc, endUtc } = projectDayBounds('2026-08-04');

    // Paris est à UTC+2 en août : minuit local vaut 22h UTC la veille.
    expect(startUtc).toBe('2026-08-03T22:00:00.000Z');
    expect(endUtc).toBe('2026-08-04T22:00:00.000Z');
  });

  it("cadre une journée d'heure d'hiver sur minuit à Paris", () => {
    const { startUtc, endUtc } = projectDayBounds('2026-01-15');

    // Paris est à UTC+1 en janvier.
    expect(startUtc).toBe('2026-01-14T23:00:00.000Z');
    expect(endUtc).toBe('2026-01-15T23:00:00.000Z');
  });

  // Les deux cas qui justifient de calculer l'offset par jour plutôt que de le
  // figer : un offset constant produirait une journée de 24 h, donc une heure
  // perdue en mars et une heure comptée deux fois en octobre.
  it("rend une journée de 23 heures au passage à l'heure d'été", () => {
    const { startUtc, endUtc } = projectDayBounds('2026-03-29');
    const hours = (Date.parse(endUtc) - Date.parse(startUtc)) / 3_600_000;

    expect(hours).toBe(23);
  });

  it("rend une journée de 25 heures au retour à l'heure d'hiver", () => {
    const { startUtc, endUtc } = projectDayBounds('2026-10-25');
    const hours = (Date.parse(endUtc) - Date.parse(startUtc)) / 3_600_000;

    expect(hours).toBe(25);
  });

  it('enchaîne les journées sans trou ni recouvrement', () => {
    const veille = projectDayBounds('2026-10-24');
    const bascule = projectDayBounds('2026-10-25');
    const lendemain = projectDayBounds('2026-10-26');

    expect(veille.endUtc).toBe(bascule.startUtc);
    expect(bascule.endUtc).toBe(lendemain.startUtc);
  });
});

describe('projectHourOf', () => {
  it("lit l'heure dans le fuseau du projet et non en UTC", () => {
    // 21h30 UTC en août, soit 23h30 à Paris : la tranche appartient encore à
    // la journée en cours pour le lecteur.
    expect(projectHourOf('2026-08-04T21:30:00.000Z')).toBe(23);
  });

  it('rend minuit sur le premier instant de la journée locale', () => {
    const { startUtc } = projectDayBounds('2026-08-04');

    expect(projectHourOf(startUtc)).toBe(0);
  });

  it('reste dans 0-23 sur le dernier instant de la journée locale', () => {
    const { endUtc } = projectDayBounds('2026-08-04');
    const dernierInstant = new Date(Date.parse(endUtc) - 1).toISOString();

    expect(projectHourOf(dernierInstant)).toBe(23);
  });

  it('accepte un fuseau explicite', () => {
    expect(projectHourOf('2026-08-04T21:30:00.000Z', 'UTC')).toBe(21);
    expect(projectHourOf('2026-08-04T21:30:00.000Z', PROJECT_TIME_ZONE)).toBe(
      23,
    );
  });
});

describe('shiftDay', () => {
  it('franchit une fin de mois', () => {
    expect(shiftDay('2026-08-31', 1)).toBe('2026-09-01');
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
  });

  it("ne perd pas de jour au changement d'heure", () => {
    expect(shiftDay('2026-10-24', 1)).toBe('2026-10-25');
    expect(shiftDay('2026-10-25', 1)).toBe('2026-10-26');
  });
});
