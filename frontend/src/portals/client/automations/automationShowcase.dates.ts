/**
 * Arithmétique de jour du portail automatisations.
 *
 * Un jour est ici une chaîne « AAAA-MM-JJ », jamais un `Date` : c'est ce que
 * transporte le contrat de données (`AutomationPipelineDay.date`), ce que porte
 * l'URL et ce qu'attend un `<input type="date">`. Ce format se compare aussi
 * directement avec `<` et `>`, ce dont dépendent le bornage de l'historique et
 * l'état désactivé des boutons de navigation.
 *
 * Tous les calculs passent par un `Date` positionné en UTC : décaler un jour
 * dans le fuseau du lecteur ferait disparaître ou dupliquer une date aux
 * changements d'heure.
 */

/** Jour au format « 2026-08-04 ». Alias de documentation, pas de garantie. */
export type IsoDay = string;

const ISO_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Valide une valeur venue de l'URL ou d'un champ de saisie. */
export function isIsoDay(value: string): boolean {
  return (
    ISO_DAY_PATTERN.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
  );
}

function toUtcDate(day: IsoDay): Date {
  return new Date(`${day}T00:00:00Z`);
}

/**
 * Jour courant DANS le fuseau donné, qui n'est pas celui du lecteur : à 00h30
 * à Paris, quelqu'un qui consulte depuis Montréal doit voir la même journée.
 *
 * `format()` est inutilisable ici, la locale française rendant « 04/08/2026 » :
 * `formatToParts` isole chaque champ quelle que soit la décoration.
 */
export function todayIn(timeZone: string): IsoDay {
  const parts = new Intl.DateTimeFormat("fr-FR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone,
  }).formatToParts(new Date());

  const valueOf = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${valueOf("year")}-${valueOf("month")}-${valueOf("day")}`;
}

export function shiftDay(day: IsoDay, days: number): IsoDay {
  const date = toUtcDate(day);

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

export function clampDay(day: IsoDay, earliest: IsoDay, latest: IsoDay): IsoDay {
  if (day < earliest) return earliest;
  if (day > latest) return latest;

  return day;
}

/** Jour de la semaine, 0 pour dimanche. */
export function weekdayOf(day: IsoDay): number {
  return toUtcDate(day).getUTCDay();
}

/**
 * Décalage UTC du fuseau ce jour-là, « +02:00 ».
 *
 * Calculé et non codé en dur : une fenêtre de trente jours traverse le
 * changement d'heure, et un offset figé décalerait d'une heure toutes les
 * arrivées de la moitié de l'année.
 */
export function utcOffsetOf(day: IsoDay, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "longOffset",
  }).formatToParts(new Date(`${day}T12:00:00Z`));

  const name =
    parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT";

  // « GMT+02:00 », ou « GMT » seul sur le méridien de Greenwich.
  const offset = name.replace("GMT", "");

  return offset === "" ? "+00:00" : offset;
}

const RELATIVE_DAY_FORMATTER = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

const FULL_DAY_FORMATTER = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * Libellé destiné à s'insérer dans une phrase : « Leads reçus {…} ».
 *
 * Les deux derniers jours sont nommés plutôt que datés : c'est le cas de
 * consultation courant, et le lecteur n'a alors aucun calcul à faire pour
 * savoir où il se trouve.
 */
export function formatDayLabel(day: IsoDay, today: IsoDay): string {
  if (day === today) return "aujourd'hui";
  if (day === shiftDay(today, -1)) return "hier";

  return `le ${RELATIVE_DAY_FORMATTER.format(toUtcDate(day))}`;
}

/** Date complète, réservée aux libellés d'accessibilité. */
export function formatFullDay(day: IsoDay): string {
  return FULL_DAY_FORMATTER.format(toUtcDate(day));
}
