/**
 * Arithmétique de jour dans le fuseau du projet.
 *
 * Le module automation raisonne en UTC, parce que `automation_logs.timestamp_utc`
 * est en UTC. Mais une « journée » et une « tranche de deux heures » sont des
 * notions locales : une exécution de 23h30 à Paris appartient à la journée en
 * cours pour le lecteur, alors qu'elle est déjà le lendemain en UTC. Découper en
 * UTC décalerait donc toutes les tranches de une à deux heures selon la saison.
 *
 * Tout ce qui suit est pur : mêmes entrées, mêmes sorties, aucune lecture de
 * l'horloge sauf dans `todayIn`, qui est la seule fonction à en avoir besoin.
 */

/** Jour au format « 2026-08-04 ». Alias de documentation, pas de garantie. */
export type IsoDay = string;

/**
 * Fuseau de référence des automatisations. Unique pour l'instant : les projets
 * ne portent pas encore de fuseau, et le supposer serait inventer une donnée.
 */
export const PROJECT_TIME_ZONE = 'Europe/Paris';

const ISO_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDay(value: string): boolean {
  return (
    ISO_DAY_PATTERN.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
  );
}

/**
 * Extrait un champ de date dans un fuseau donné.
 *
 * `format()` est inutilisable ici : la locale rend « 04/08/2026 » ou « 08 h »,
 * dont l'analyse dépendrait de la locale du serveur. `formatToParts` isole
 * chaque champ quelle que soit la décoration.
 */
function partsIn(
  date: Date,
  timeZone: string,
  options: Intl.DateTimeFormatOptions,
): (type: string) => string {
  const parts = new Intl.DateTimeFormat('en-US', {
    ...options,
    timeZone,
  }).formatToParts(date);

  return (type: string) =>
    parts.find((part) => part.type === type)?.value ?? '';
}

/** Jour courant DANS le fuseau donné, qui n'est pas celui du serveur. */
export function todayIn(timeZone: string = PROJECT_TIME_ZONE): IsoDay {
  const valueOf = partsIn(new Date(), timeZone, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  return `${valueOf('year')}-${valueOf('month')}-${valueOf('day')}`;
}

export function shiftDay(day: IsoDay, days: number): IsoDay {
  const date = new Date(`${day}T00:00:00Z`);

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

/** Décalage UTC du fuseau à un instant donné, en minutes. */
function utcOffsetMinutesAt(instant: Date, timeZone: string): number {
  const valueOf = partsIn(instant, timeZone, { timeZoneName: 'longOffset' });

  // « GMT+02:00 », ou « GMT » seul sur le méridien de Greenwich.
  const offset = valueOf('timeZoneName').replace('GMT', '');
  if (offset === '') return 0;

  const [hours, minutes] = offset.slice(1).split(':').map(Number);
  const sign = offset.startsWith('-') ? -1 : 1;

  return sign * (hours * 60 + minutes);
}

/**
 * Instant UTC correspondant à minuit local d'une journée.
 *
 * Le décalage se lit à l'instant cherché, pas à un instant arbitraire de la
 * journée : les jours de bascule ont deux décalages, et celui de midi n'est pas
 * celui de minuit. D'où les deux passes : la première donne un candidat, la
 * seconde vérifie que le décalage y est bien celui qu'on a appliqué. Une seule
 * correction suffit, aucun fuseau ne changeant deux fois d'heure en un jour.
 */
function localMidnightUtc(day: IsoDay, timeZone: string): string {
  const naive = Date.parse(`${day}T00:00:00Z`);

  const premierEssai = utcOffsetMinutesAt(new Date(naive), timeZone);
  const candidat = new Date(naive - premierEssai * 60_000);

  const reel = utcOffsetMinutesAt(candidat, timeZone);

  return reel === premierEssai
    ? candidat.toISOString()
    : new Date(naive - reel * 60_000).toISOString();
}

/**
 * Fenêtre UTC couvrant une journée calendaire du fuseau projet.
 *
 * Bornes semi-ouvertes `[startUtc, endUtc[` : la borne haute est le minuit du
 * jour suivant, calculé avec SON propre décalage. Un jour de bascule dure ainsi
 * 23 ou 25 heures et non 24, ce qui évite l'heure perdue en mars et l'heure
 * comptée deux fois en octobre.
 */
export function projectDayBounds(
  day: IsoDay,
  timeZone: string = PROJECT_TIME_ZONE,
): { startUtc: string; endUtc: string } {
  return {
    startUtc: localMidnightUtc(day, timeZone),
    endUtc: localMidnightUtc(shiftDay(day, 1), timeZone),
  };
}

/** Heure 0-23 d'un instant, lue dans le fuseau projet. */
export function projectHourOf(
  iso: string,
  timeZone: string = PROJECT_TIME_ZONE,
): number {
  const valueOf = partsIn(new Date(iso), timeZone, {
    hour: '2-digit',
    hourCycle: 'h23',
  });

  return Number(valueOf('hour'));
}
