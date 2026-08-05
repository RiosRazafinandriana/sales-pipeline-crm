import { Cog } from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties } from "react";

import { formatDayLabel, todayIn } from "../automationShowcase.dates";
import type {
  AutomationAccent,
  AutomationDaySlot,
  AutomationGraph,
  AutomationPipelineInsights,
  AutomationScene,
} from "../automationShowcase.types";
import styles from "./AutomationPipeline.module.css";

type AutomationPipelineProps = {
  graph: AutomationGraph;
  accent: AutomationAccent;
  insights: AutomationPipelineInsights;
  scene: AutomationScene;
  variant?: "full" | "preview";
};

/**
 * Durée d'un tour complet. La lumière parcourt la voie de collecte pendant les
 * 45 premiers pour cent, traverse les engrenages, puis parcourt la voie de
 * sortie de 50 à 95 %. Le reste du cycle est une respiration.
 *
 * Ces trois nombres sont repris tels quels dans les keyframes CSS, où ils ne
 * peuvent PAS être des var() : toute modification ici doit être reportée dans
 * `sparkSweepIn` et `sparkSweepOut`.
 */
const FLOW_CYCLE_MS = 18_000;
const SWEEP_IN_START = 0;
const SWEEP_IN_END = 0.45;
const SWEEP_OUT_START = 0.5;
const SWEEP_OUT_END = 0.95;

/** Durée d'une tranche d'agrégation, en heures. */
const SLOT_HOURS = 2;

const SLOT_COUNT = 24 / SLOT_HOURS;

/**
 * Les trois voies du pipeline représentent trois moments de la journée, lues de
 * haut en bas dans l'ordre chronologique. `y` est exprimé dans le viewBox.
 *
 * `buckets` donne les heures de début des pics de la voie. La nuit est
 * regroupée en un seul pic 00h-08h : découpée en quatre tranches de deux
 * heures presque toujours vides, elle imposait une longue portion plate avant
 * le premier pic. Ces bornes sont FIXES et non déduites des données, sans quoi
 * la forme de la voie changerait d'un jour à l'autre et deux consultations
 * successives deviendraient incomparables.
 *
 * Chaque voie porte ainsi trois pics, ce qui donne un rythme identique partout.
 */
const WINDOWS = [
  {
    id: "morning",
    startHour: 0,
    endHour: 12,
    label: "00h - 12h",
    buckets: [0, 8, 10],
    y: 126,
  },
  {
    id: "afternoon",
    startHour: 12,
    endHour: 18,
    label: "12h - 18h",
    buckets: [12, 14, 16],
    y: 224,
  },
  {
    id: "evening",
    startHour: 18,
    endHour: 24,
    label: "18h - 24h",
    buckets: [18, 20, 22],
    y: 322,
  },
] as const;

const VIEWBOX_WIDTH = 1200;
const VIEWBOX_HEIGHT = 440;

/**
 * Le ratio de la scène est celui du viewBox, à la décimale près : les échelles
 * x et y sont donc identiques et le SVG n'est pas déformé, ce qui autorise à y
 * placer du texte et à raisonner en longueur de tracé. Toute autre valeur
 * étirerait les libellés et fausserait les fractions calculées plus bas.
 */
const STAGE_RATIO = (VIEWBOX_WIDTH / VIEWBOX_HEIGHT).toFixed(3);

/** Repères du couloir, en unités du viewBox. */
const RAIL_START = 208;
const GEARS_START = 454;
const GEARS_END = 704;
const RAIL_END = 992;

/** Hauteur d'un pic : plancher, puis part proportionnelle au volume. */
const PEAK_BASE = 8;
const PEAK_RANGE = 26;

/** Voie centrale, la seule rendue dans l'aperçu de la carte de liste. */
const PREVIEW_WINDOW_INDEX = 1;

type DaySlot = {
  key: string;
  /** Heure de début de la tranche, de 0 à 22. */
  startHour: number;
  /** Libellé de plage, « 08-10 ». */
  label: string;
  count: number;
  /** Part de `count` traitée en rattrapage après une reprise du scénario. */
  catchUp: number;
  windowIndex: number;
};

/** Groupe de tranches porté par un seul pic de la voie. */
type DayBucket = {
  key: string;
  /** Plage horaire, « 00h - 08h ». */
  time: string;
  count: number;
  startHour: number;
  endHour: number;
};

/** Fenêtre de visibilité d'un libellé, en fraction du tracé parcouru. */
type FlowLabel = {
  key: string;
  /** Plage horaire, « 12h - 14h ». */
  time: string;
  count: number;
  from: number;
  to: number;
  /** Fraction du tracé où se trouve la pointe. Sert à caler la frise. */
  apex: number;
};

type LaneGeometry = {
  windowIndex: number;
  /** Tracé de collecte : la ligne et ses pics fixes. */
  profileD: string;
  /** Tracé de sortie : une simple droite, il n'y a pas de volume à profiler. */
  outputD: string;
  labels: FlowLabel[];
};

function getLayerNodes(graph: AutomationGraph, role: "input" | "output") {
  return graph.layers.find((layer) => layer.role === role)?.nodes ?? [];
}

function getProcessingLabels(graph: AutomationGraph): string[] {
  return graph.layers
    .filter((layer) => layer.role === "hidden")
    .map((layer) => layer.title)
    .filter((title): title is string => Boolean(title));
}

function formatCount(value: number): string {
  return new Intl.NumberFormat("fr-FR").format(value);
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function windowIndexOf(hour: number): number {
  return WINDOWS.findIndex(
    (window) => hour >= window.startHour && hour < window.endHour,
  );
}

/**
 * Complète les tranches reçues de leur habillage d'affichage.
 *
 * Le regroupement horaire lui-même est fait par le serveur : l'heure d'une
 * exécution se lit dans le fuseau du projet, et le refaire ici suivrait le
 * fuseau du lecteur, plaçant les mêmes exécutions dans des tranches
 * différentes selon d'où l'on consulte.
 *
 * La grille est reconstruite en entier plutôt que projetée depuis la réponse :
 * les douze tranches doivent exister même si l'API en omettait une, sans quoi
 * la frise se redessinerait au fil de la journée.
 */
function hydrateSlots(slots: AutomationDaySlot[]): DaySlot[] {
  const received = new Map(slots.map((slot) => [slot.startHour, slot]));

  return Array.from({ length: SLOT_COUNT }, (_, index) => {
    const startHour = index * SLOT_HOURS;
    const slot = received.get(startHour);

    return {
      key: `slot-${pad(startHour)}`,
      startHour,
      label: `${pad(startHour)}-${pad(startHour + SLOT_HOURS)}`,
      count: slot?.count ?? 0,
      catchUp: slot?.catchUp ?? 0,
      windowIndex: windowIndexOf(startHour),
    };
  });
}

/**
 * Regroupe les tranches de deux heures d'une voie en ses pics.
 *
 * Une tranche appartient au dernier seuil de `buckets` qu'elle atteint : c'est
 * la seule règle, et elle vaut aussi bien pour le pic de nuit qui en absorbe
 * quatre que pour les pics de deux heures.
 */
function buildBuckets(windowIndex: number, slots: DaySlot[]): DayBucket[] {
  const window = WINDOWS[windowIndex];

  return window.buckets.map((startHour, index) => {
    const endHour = window.buckets[index + 1] ?? window.endHour;
    const count = slots
      .filter((slot) => slot.startHour >= startHour && slot.startHour < endHour)
      .reduce((total, slot) => total + slot.count, 0);

    return {
      key: `bucket-${pad(startHour)}`,
      time: `${pad(startHour)}h - ${pad(endHour)}h`,
      count,
      startHour,
      endHour,
    };
  });
}

/**
 * Construit la géométrie d'une voie : le profil de la journée pour cette
 * fenêtre, puis la fenêtre de visibilité de chaque libellé.
 *
 * Les pics sont faits de segments DROITS, et non de courbes : leur longueur se
 * calcule alors exactement, ce dont dépend toute la synchronisation. La
 * lumière avance à vitesse constante en longueur de tracé, l'étiquette suit le
 * même tracé, elles sont donc verrouillées ensemble par construction.
 */
function buildLaneGeometry(
  windowIndex: number,
  buckets: DayBucket[],
  peak: number,
): LaneGeometry {
  const window = WINDOWS[windowIndex];
  const step = (GEARS_START - RAIL_START) / Math.max(1, buckets.length);
  const points: [number, number][] = [[RAIL_START, window.y]];
  const apexIndexes = new Map<string, number>();

  buckets.forEach((bucket, index) => {
    if (bucket.count === 0) return;

    const centerX = RAIL_START + step * (index + 0.5);
    const height = PEAK_BASE + (bucket.count / peak) * PEAK_RANGE;

    points.push([centerX - step * 0.32, window.y]);
    apexIndexes.set(bucket.key, points.length);
    points.push([centerX, window.y - height]);
    points.push([centerX + step * 0.32, window.y]);
  });

  points.push([GEARS_START, window.y]);

  // Longueurs cumulées : la fraction d'un point est sa longueur sur le total.
  const cumulative = [0];
  for (let index = 1; index < points.length; index += 1) {
    const [x1, y1] = points[index - 1];
    const [x2, y2] = points[index];

    cumulative.push(cumulative[index - 1] + Math.hypot(x2 - x1, y2 - y1));
  }

  const total = cumulative.at(-1) ?? 1;
  const apexes = buckets
    .filter((bucket) => bucket.count > 0)
    .map((bucket) => ({
      bucket,
      fraction: (cumulative[apexIndexes.get(bucket.key) ?? 0] ?? 0) / total,
    }));

  /*
   * Chaque libellé règne de la mi-distance avec le pic précédent à la
   * mi-distance avec le suivant : la bascule se fait donc dans le creux, à
   * l'endroit où aucune tranche ne peut prétendre à la lumière.
   */
  const labels: FlowLabel[] = apexes.map((item, index) => ({
    key: item.bucket.key,
    time: item.bucket.time,
    count: item.bucket.count,
    from: index === 0 ? 0 : (apexes[index - 1].fraction + item.fraction) / 2,
    to:
      index === apexes.length - 1
        ? 1
        : (item.fraction + apexes[index + 1].fraction) / 2,
    apex: item.fraction,
  }));

  return {
    windowIndex,
    profileD: points
      .map(([x, y], index) => `${index === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(" "),
    outputD: `M ${GEARS_END} ${window.y} L ${RAIL_END} ${window.y}`,
    labels,
  };
}

/**
 * Traduit une fenêtre de tracé en `keyTimes` SMIL d'opacité.
 *
 * Les valeurs sont toujours six, croissantes, bornées à 0 et 1 : SMIL rejette
 * silencieusement une liste non monotone, et l'étiquette resterait alors
 * invisible sans qu'aucune erreur ne le signale.
 */
function opacityKeyTimes(from: number, to: number, start: number, span: number) {
  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  const a = clamp(start + from * span);
  const b = clamp(start + to * span);
  const edge = 0.004;

  const times = [0, a, Math.min(b, a + edge), Math.max(a, b - edge), b, 1];

  // Monotonie garantie même quand deux bornes se confondent.
  for (let index = 1; index < times.length; index += 1) {
    times[index] = Math.max(times[index], times[index - 1]);
  }

  return times.map((value) => value.toFixed(4)).join(";");
}

/**
 * Carte portée par la lumière : la plage horaire, puis le volume.
 *
 * Ses dimensions sont fixes et exprimées en unités du viewBox. Un SVG ne sait
 * pas ajuster un fond à son texte : mesurer au runtime coûterait un reflow par
 * frame, alors qu'un gabarit fixe suffit à des libellés de longueur connue.
 */
const CARD_WIDTH = 82;
const CARD_HEIGHT = 34;
/** Écart entre le point porteur et le bas de la carte. */
const CARD_GAP = 11;

/**
 * Glyphe de signature porté par une étiquette en mouvement.
 *
 * Dessiné dans un carré de 14 unités centré sur l'origine, ce qui permet de le
 * poser par une simple translation sans calculer de largeur. Chaque scène a le
 * sien, faute de quoi les étiquettes de toutes les automatisations seraient
 * indiscernables.
 */
function SceneGlyph({ scene }: { scene: AutomationScene }) {
  if (scene === "mailing") {
    return (
      <>
        <rect x="-7" y="-5" width="14" height="10" rx="1.5" />
        <path d="M-6.4 -4.2 0 0.6 6.4 -4.2" />
      </>
    );
  }

  if (scene === "scoring") {
    // Cadran ouvert vers le bas, aiguille figée à mi-course : un demi-cercle se
    // lit comme une jauge là où un cercle complet se lirait comme un point.
    return (
      <>
        <path d="M-6.5 3.5a6.5 6.5 0 0 1 13 0" />
        <path d="M0 3.5 3.8 -2.2" />
        <circle cx="0" cy="3.5" r="1.3" />
      </>
    );
  }

  if (scene === "handoff") {
    // Carte de suivi : un rectangle et sa languette d'étiquette.
    return (
      <>
        <rect x="-6" y="-6" width="12" height="12" rx="1.5" />
        <path d="M-3.2 -2.4h6.4M-3.2 1.2h3.6" />
      </>
    );
  }

  // Repli : une pastille pleine, sobre, qui ne raconte rien de faux.
  return <circle cx="0" cy="0" r="3.4" />;
}

function FlowCard({
  time,
  count,
  scene,
}: {
  time: string;
  count: number;
  scene: AutomationScene;
}) {
  const top = -CARD_GAP - CARD_HEIGHT;

  return (
    <g className={styles.flowCard}>
      <rect
        x={-CARD_WIDTH / 2}
        y={top}
        width={CARD_WIDTH}
        height={CARD_HEIGHT}
        rx="4"
      />
      {/* Glyphe posé hors de la carte : aucun calcul de largeur à faire. */}
      <g
        className={styles.flowGlyph}
        transform={`translate(${-CARD_WIDTH / 2 - 12} ${top + CARD_HEIGHT / 2})`}
      >
        <SceneGlyph scene={scene} />
      </g>
      <text className={styles.flowCardTime} y={top + 14} textAnchor="middle">
        {time}
      </text>
      <text className={styles.flowCardCount} y={top + 27} textAnchor="middle">
        {formatCount(count)} leads
      </text>
    </g>
  );
}

/**
 * Signature centrale : le geste propre à l'automatisation, là où deux
 * engrenages disaient « traitement » sans rien apprendre à personne.
 *
 * Le gabarit est imposé, 156 × 124, celui du bloc remplacé : les rails du SVG
 * de fond réservent cet espace entre `GEARS_START` et `GEARS_END`, un dessin
 * plus large déborderait sur les voies.
 *
 * Toutes les scènes partagent le même viewBox et la même discipline de trait,
 * pour qu'elles se lisent comme une famille et non comme quatre illustrations
 * rapportées.
 */
function SignatureNode({
  scene,
  animated,
}: {
  scene: AutomationScene;
  animated: boolean;
}) {
  return (
    <div
      className={styles.signature}
      data-scene={scene}
      data-animated={animated ? "" : undefined}
      aria-hidden="true"
    >
      <svg viewBox="0 0 156 124" focusable="false">
        {scene === "scoring" && (
          <>
            {/*
              Cadran ouvert de 210° à 330°, aiguille pivotant autour de son
              centre. Le « /100 » est le seul texte de la scène : c'est lui qui
              fait comprendre qu'on note, et non qu'on mesure une vitesse.
            */}
            <path className={styles.signatureTrack} d="M34 84a44 44 0 0 1 88 0" />
            {/*
              `pathLength` normalise l'arc à 100 : le remplissage se pilote alors
              en pourcentage, indépendamment de la longueur réelle du tracé.
            */}
            <path
              className={styles.signatureFill}
              d="M34 84a44 44 0 0 1 88 0"
              pathLength="100"
            />
            {/* Graduations posées juste sous l'arc, hors de la course de l'aiguille. */}
            {[0, 1, 2, 3, 4].map((index) => {
              const angle = Math.PI - (index * Math.PI) / 4;

              return (
                <line
                  key={index}
                  className={styles.signatureTick}
                  x1={78 + Math.cos(angle) * 44}
                  y1={84 - Math.sin(angle) * 44}
                  x2={78 + Math.cos(angle) * 38}
                  y2={84 - Math.sin(angle) * 38}
                />
              );
            })}
            <g className={styles.signatureNeedle}>
              <line x1="78" y1="84" x2="78" y2="46" />
            </g>
            <circle className={styles.signatureHub} cx="78" cy="84" r="5" />
            <text className={styles.signatureValue} x="78" y="108">
              /100
            </text>
          </>
        )}

        {scene === "mailing" && (
          <>
            {/*
              Enveloppe vue de face, rabat ouvert vers le haut, et trois traits
              de fuite qui partent vers la droite : le mouvement dit « envoyé »
              là où une enveloppe seule dirait « courrier ».
            */}
            <g className={styles.signatureEnvelope}>
              <rect x="42" y="46" width="72" height="50" rx="4" />
              <path d="M42 50 78 76 114 50" />
              <path className={styles.signatureFlap} d="M42 50 78 24 114 50" />
            </g>
            {[0, 1, 2].map((index) => (
              <line
                key={index}
                className={styles.signatureTrail}
                style={{ "--trail-index": index } as CSSProperties}
                x1="118"
                y1={58 + index * 13}
                x2="146"
                y2={58 + index * 13}
              />
            ))}
          </>
        )}

        {scene === "handoff" && (
          <>
            {/*
              Colonne de suivi et carte qui s'y dépose. Deux cartes déjà en
              place donnent l'échelle, la troisième descend à chaque passage.
            */}
            <rect
              className={styles.signatureColumn}
              x="46"
              y="26"
              width="64"
              height="86"
              rx="5"
            />
            <rect className={styles.signatureSlot} x="55" y="70" width="46" height="14" rx="3" />
            <rect className={styles.signatureSlot} x="55" y="90" width="46" height="14" rx="3" />
            <g className={styles.signatureCard}>
              <rect x="55" y="44" width="46" height="18" rx="3" />
              <line x1="61" y1="50" x2="87" y2="50" />
              <line x1="61" y1="56" x2="76" y2="56" />
            </g>
          </>
        )}
      </svg>

      {/* Repli : les engrenages d'origine, pour un scénario non documenté. */}
      {scene === "generic" && (
        <div className={styles.gearCluster}>
          <Cog className={styles.gearLarge} strokeWidth={1.25} />
          <Cog className={styles.gearSmall} strokeWidth={1.35} />
          <span className={styles.processingCore} />
        </div>
      )}
    </div>
  );
}

/** Intitulé de la colonne de sortie, propre au geste de l'automatisation. */
const OUTCOME_EYEBROW: Record<AutomationScene, string> = {
  scoring: "Base qualifiée",
  mailing: "Destinataires",
  handoff: "Tableau commercial",
  generic: "Base qualifiée",
};

/**
 * Pictogramme du résultat. Même gabarit de 132 × 112 pour les quatre scènes,
 * afin que le nœud garde la même hauteur d'une automatisation à l'autre.
 */
function OutcomeIcon({ scene }: { scene: AutomationScene }) {
  if (scene === "mailing") {
    // Trois silhouettes : « des leads » se lit mieux qu'une personne isolée.
    return (
      <svg viewBox="0 0 132 112" focusable="false">
        {[22, 66, 110].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="40" r="13" />
            <path d={`M${cx - 16} 98c0-18 7-30 16-30s16 12 16 30`} />
          </g>
        ))}
      </svg>
    );
  }

  if (scene === "scoring") {
    /*
     * Trois pastilles en éventail, une par température. Elles reprennent les
     * trois sorties du graphe, ce qui fait du nœud le prolongement de la
     * légende plutôt qu'une illustration de plus.
     */
    return (
      <svg viewBox="0 0 132 112" focusable="false">
        <path d="M14 56h22" />
        {[
          { cy: 22, tone: "danger" },
          { cy: 56, tone: "warning" },
          { cy: 90, tone: "info" },
        ].map(({ cy, tone }) => (
          <g key={tone} data-tone={tone}>
            <path d={`M36 56 62 ${cy}`} />
            <rect x="62" y={cy - 13} width="56" height="26" rx="13" />
            <circle className={styles.outcomeDot} cx="78" cy={cy} r="5" />
          </g>
        ))}
      </svg>
    );
  }

  if (scene === "handoff") {
    // Colonne de suivi garnie : le résultat est une carte de plus dans la pile.
    return (
      <svg viewBox="0 0 132 112" focusable="false">
        <rect x="26" y="8" width="80" height="96" rx="7" />
        <path d="M26 30h80" />
        {[42, 62, 82].map((y) => (
          <rect key={y} x="38" y={y} width="56" height="14" rx="4" />
        ))}
      </svg>
    );
  }

  // Repli : le cylindre, qui reste juste pour une écriture en base.
  return (
    <svg viewBox="0 0 132 112" focusable="false">
      <ellipse cx="66" cy="16" rx="35" ry="10" />
      <path d="M31 16v62c0 6 16 12 35 12s35-6 35-12V16" />
      <path d="M31 46c0 6 16 12 35 12s35-6 35-12" />
      <path d="M31 77c0 6 16 12 35 12s35-6 35-12" />
    </svg>
  );
}

/**
 * Nœud de sortie. Un seul composant pour les quatre scènes : le bloc de texte,
 * la métrique et l'horodatage sont identiques partout, seule l'icône change.
 * Les dupliquer par métaphore, comme c'était le cas, faisait diverger les
 * corrections d'un nœud à l'autre.
 */
function OutcomeNode({
  scene,
  label,
  caption,
  variant,
  metricValue,
  metricLabel,
  eventLabel,
  eventTime,
}: {
  scene: AutomationScene;
  label: string;
  caption: string;
  variant: "full" | "preview";
  metricValue: string;
  metricLabel: string;
  eventLabel: string;
  eventTime: string;
}) {
  const isPreview = variant === "preview";

  return (
    <div className={styles.databaseNode} data-side="qualified">
      <div className={styles.outcomeIcon} data-scene={scene} aria-hidden="true">
        <OutcomeIcon scene={scene} />
        <span className={styles.databaseSignal} />
      </div>
      {!isPreview && (
        <div className={styles.databaseCopy}>
          <span className={styles.databaseEyebrow}>{OUTCOME_EYEBROW[scene]}</span>
          <strong>{label}</strong>
          <span>{caption}</span>
          <div className={styles.databaseMetric}>
            <strong>{metricValue}</strong>
            <span>{metricLabel}</span>
          </div>
          <span className={styles.databaseEvent}>
            {eventLabel} <time>{eventTime}</time>
          </span>
        </div>
      )}
    </div>
  );
}

/** Base source. Le cylindre reste juste : la donnée vient bien d'une table. */
function SourceNode({
  label,
  caption,
  variant,
  metricValue,
  metricLabel,
  eventLabel,
  eventTime,
  slots,
}: {
  label: string;
  caption: string;
  variant: "full" | "preview";
  metricValue: string;
  metricLabel: string;
  eventLabel: string;
  eventTime: string;
  slots?: DaySlot[];
}) {
  const isPreview = variant === "preview";
  // `slots` est trié du matin vers le soir : les dernières tranches sont donc
  // en fin de tableau, et on les remet en tête pour l'affichage.
  const latest = slots ? slots.slice(-3).reverse() : [];

  return (
    <div className={styles.databaseNode} data-side="source">
      <div className={styles.databaseIcon} aria-hidden="true">
        <svg viewBox="0 0 96 112" focusable="false">
          <ellipse cx="48" cy="16" rx="35" ry="10" />
          <path d="M13 16v62c0 6 16 12 35 12s35-6 35-12V16" />
          <path d="M13 46c0 6 16 12 35 12s35-6 35-12" />
          <path d="M13 77c0 6 16 12 35 12s35-6 35-12" />
        </svg>
        <span className={styles.databaseSignal} />
      </div>
      {!isPreview && (
        <div className={styles.databaseCopy}>
          <span className={styles.databaseEyebrow}>Base source</span>
          <strong>{label}</strong>
          <span>{caption}</span>
          <div className={styles.databaseMetric}>
            <strong>{metricValue}</strong>
            <span>{metricLabel}</span>
          </div>
          <span className={styles.databaseEvent}>
            {eventLabel} <time>{eventTime}</time>
          </span>
        </div>
      )}
      {!isPreview && latest.length > 0 && (
        <div className={styles.databaseBatches} aria-label="Dernières tranches">
          <span className={styles.databaseBatchesTitle}>Dernières tranches</span>
          <div className={styles.databaseBatchList}>
            {latest.map((slot) => (
              <span key={slot.key} className={styles.databaseBatch}>
                <time>{slot.label}</time>
                <strong>{formatCount(slot.count)}</strong>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Groupe d'étiquettes porté par la lumière.
 *
 * Toutes les étiquettes d'une voie partagent UN seul `animateMotion` : elles
 * sont donc exactement au même point à chaque instant, et seule la visibilité
 * les distingue. Une étiquette par tranche avec un mouvement propre coûterait
 * autant d'animations et finirait par dériver.
 */
function FlowLabels({
  path,
  labels,
  start,
  end,
  scene,
}: {
  path: string;
  labels: FlowLabel[];
  start: number;
  end: number;
  scene: AutomationScene;
}) {
  const span = end - start;
  const duration = `${FLOW_CYCLE_MS}ms`;

  return (
    <g>
      <animateMotion
        path={path}
        dur={duration}
        repeatCount="indefinite"
        rotate="0"
        calcMode="linear"
        keyPoints={start > 0 ? "0;0;1;1" : "0;1;1"}
        keyTimes={start > 0 ? `0;${start};${end};1` : `0;${end};1`}
      />
      {labels.map((label) => (
        <g key={label.key} opacity="0">
          <animate
            attributeName="opacity"
            dur={duration}
            repeatCount="indefinite"
            calcMode="linear"
            values="0;0;1;1;0;0"
            keyTimes={opacityKeyTimes(label.from, label.to, start, span)}
          />
          <FlowCard time={label.time} count={label.count} scene={scene} />
        </g>
      ))}
    </g>
  );
}

export function AutomationPipeline({
  graph,
  accent,
  insights,
  scene,
  variant = "full",
}: AutomationPipelineProps) {
  const isPreview = variant === "preview";
  const { day } = insights;

  const slots = useMemo(
    () => hydrateSlots(insights.slots),
    [insights.slots],
  );

  /*
   * La frise n'affiche plus forcément le jour courant : elle le nomme, faute
   * de quoi un « aujourd'hui » en dur mentirait dès qu'on remonte l'historique.
   * Le libellé sort de la même fonction que celui des métriques, les deux ne
   * peuvent donc pas diverger.
   */
  const dayLabel = useMemo(
    () => formatDayLabel(day.date, todayIn(day.timeZone)),
    [day.date, day.timeZone],
  );

  /** Pic des tranches de 2 h : l'échelle des barres de la frise. */
  const peak = useMemo(
    () => Math.max(1, ...slots.map((slot) => slot.count)),
    [slots],
  );

  const buckets = useMemo(
    () => WINDOWS.map((_, index) => buildBuckets(index, slots)),
    [slots],
  );

  /*
   * Les pics du pipeline ont leur propre échelle : un regroupement de huit
   * heures dépasse par construction la plus grosse tranche de deux heures, et
   * réutiliser l'échelle de la frise écrêterait le pic de nuit.
   */
  const bucketPeak = useMemo(
    () =>
      Math.max(1, ...buckets.flat().map((bucket) => bucket.count)),
    [buckets],
  );

  const lanes = useMemo(
    () =>
      WINDOWS.map((_, index) =>
        buildLaneGeometry(index, buckets[index], bucketPeak),
      ),
    [buckets, bucketPeak],
  );

  /*
   * SMIL ignore prefers-reduced-motion : c'est la seule raison de lire la
   * préférence en JavaScript ici. Le reste du composant la respecte en CSS.
   */
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(query.matches);

    sync();
    query.addEventListener("change", sync);

    return () => query.removeEventListener("change", sync);
  }, []);

  const inputNodes = getLayerNodes(graph, "input");
  const outputNodes = getLayerNodes(graph, "output");

  if (inputNodes.length === 0 || outputNodes.length === 0) return null;

  const processingLabels = getProcessingLabels(graph);
  const inputNode = inputNodes[0];
  const outputLayer = graph.layers.find((layer) => layer.role === "output");
  const isRecipients = scene === "mailing";
  const outputTitle =
    outputLayer?.title === "Qualification"
      ? "Leads qualifiés"
      : outputLayer?.title ?? "Résultats traités";
  const outputCaption =
    outputNodes.length > 1
      ? `${outputNodes.length} segments prêts à l'emploi`
      : outputNodes[0].caption ?? "Données prêtes à l'emploi";

  const filledSlots = slots.filter((slot) => slot.count > 0);
  const dayTotal = slots.reduce((total, slot) => total + slot.count, 0);
  const visibleLanes = isPreview ? [lanes[PREVIEW_WINDOW_INDEX]] : lanes;
  const animated = !isPreview && !reducedMotion;

  return (
    <div
      className={styles.pipeline}
      data-accent={accent}
      data-variant={variant}
      data-scene={scene}
      style={{ "--flow-cycle": `${FLOW_CYCLE_MS}ms` } as CSSProperties}
    >
      <div className={styles.stageScroll}>
        <div className={styles.stageInner}>
          <div
            className={styles.stage}
            style={
              {
                "--pipeline-ratio": isPreview ? "3.2" : STAGE_RATIO,
              } as CSSProperties
            }
          >
            <div className={styles.stageGrid} aria-hidden="true" />

            <div className={styles.laneLabel} data-position="source" aria-hidden="true">
              <span>01</span>
              {!isPreview && "Collecte"}
            </div>
            <div className={styles.laneLabel} data-position="processing" aria-hidden="true">
              <span>02</span>
              {!isPreview && "Qualification"}
            </div>
            <div className={styles.laneLabel} data-position="qualified" aria-hidden="true">
              <span>03</span>
              {!isPreview && (isRecipients ? "Envoi" : "Activation")}
            </div>

            <svg
              className={styles.flowCanvas}
              viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
              preserveAspectRatio="none"
              aria-hidden="true"
              focusable="false"
            >
              {visibleLanes.map((lane) => {
                const window = WINDOWS[lane.windowIndex];

                return (
                  <g key={window.id}>
                    {/* Le profil et ses pics : fixes, ils décrivent la journée. */}
                    <path className={styles.flowProfile} d={lane.profileD} />
                    <path className={styles.flowProfile} d={lane.outputD} />

                    {!isPreview && (
                      <text
                        className={styles.flowWindowLabel}
                        x={RAIL_START}
                        y={window.y + 13}
                      >
                        {window.label}
                      </text>
                    )}

                    {/*
                      La lumière. Un tiret court qui avance le long du MÊME
                      tracé : il épouse donc les pics au lieu de les survoler.
                      pathLength normalise à 1000, ce qui rend la keyframe
                      indépendante de la longueur réelle de la voie.
                    */}
                    {(animated || isPreview) && (
                      <>
                        <path
                          className={styles.flowSparkIn}
                          d={lane.profileD}
                          pathLength="1000"
                        />
                        <path
                          className={styles.flowSparkOut}
                          d={lane.outputD}
                          pathLength="1000"
                        />
                      </>
                    )}

                    {animated && lane.labels.length > 0 && (
                      <>
                        <FlowLabels
                          path={lane.profileD}
                          labels={lane.labels}
                          start={SWEEP_IN_START}
                          end={SWEEP_IN_END}
                          scene={scene}
                        />
                        <FlowLabels
                          path={lane.outputD}
                          labels={lane.labels}
                          start={SWEEP_OUT_START}
                          end={SWEEP_OUT_END}
                          scene={scene}
                        />
                      </>
                    )}

                    {/*
                      En mouvement réduit, aucune carte n'est posée sur les
                      pics : huit cartes fixes se chevaucheraient d'une voie à
                      l'autre. Le profil garde la forme de la journée et la
                      frise, juste en dessous, porte tous les chiffres.
                    */}
                  </g>
                );
              })}
            </svg>

            <div className={styles.sourcePosition}>
              <SourceNode
                label={inputNode.label ?? "Nouveau lead"}
                caption={inputNode.caption ?? "Fiche prospect créée"}
                variant={variant}
                metricValue={formatCount(insights.sourceTotal)}
                metricLabel={`leads ${insights.sourcePeriod}`}
                eventLabel="Dernière entrée"
                eventTime={insights.lastEntryAt}
                slots={filledSlots}
              />
            </div>

            <div className={styles.processingPosition}>
              <SignatureNode scene={scene} animated={animated} />
              {!isPreview && (
                <div className={styles.processingStatus}>
                  <span className={styles.processingDot} />
                  <div className={styles.processingCopy}>
                    <strong>Traitement en cours</strong>
                    <span>
                      {insights.processingBatchLabel} ·{" "}
                      {formatCount(insights.processingCount)} leads
                    </span>
                    <small>
                      {processingLabels.length} étapes ·{" "}
                      {insights.processingOperations}
                    </small>
                  </div>
                  <em>{insights.processingDuration}</em>
                </div>
              )}
            </div>

            <div className={styles.qualifiedPosition}>
              <OutcomeNode
                scene={scene}
                label={outputTitle}
                caption={outputCaption}
                variant={variant}
                metricValue={formatCount(insights.outputTotal)}
                metricLabel={`leads · ${insights.outputRate}`}
                eventLabel={isRecipients ? "Dernier envoi" : "Dernière sortie"}
                eventTime={insights.lastOutputAt}
              />
              {!isPreview && (
                <div className={styles.outputTags} aria-hidden="true">
                  {outputNodes.map((node) => (
                    <span key={node.id} data-tone={node.tone ?? "neutral"}>
                      <i />
                      {node.label ?? "Lead qualifié"}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {!isPreview && dayTotal > 0 && (
        <div className={styles.dayTimeline}>
          <div className={styles.dayTimelineHead}>
            <span>Leads traités {dayLabel}, par tranche de 2 heures</span>
            <strong>{formatCount(dayTotal)} leads</strong>
          </div>

          <ol
            className={styles.dayTrack}
            aria-label={`Leads traités ${dayLabel}, par tranche de deux heures`}
          >
            {slots.map((slot) => {
              /*
               * La barre s'allume quand la lumière passe sur le pic qui la
               * porte : les quatre tranches de la nuit s'allument donc ensemble,
               * puisqu'un seul pic les représente. Le délai est négatif, la
               * frise est en phase dès la première frame.
               */
              const bucket = buckets[slot.windowIndex]?.find(
                (item) =>
                  slot.startHour >= item.startHour &&
                  slot.startHour < item.endHour,
              );
              const label = bucket
                ? lanes[slot.windowIndex]?.labels.find(
                    (item) => item.key === bucket.key,
                  )
                : undefined;
              const delayMs = label
                ? -(SWEEP_IN_START + label.apex * (SWEEP_IN_END - SWEEP_IN_START)) *
                  FLOW_CYCLE_MS
                : 0;

              return (
                <li
                  key={slot.key}
                  className={styles.dayItem}
                  data-window={slot.windowIndex}
                  data-first={
                    slot.startHour === 0 ||
                    slot.startHour === 12 ||
                    slot.startHour === 18 ||
                    undefined
                  }
                  data-flowing={label ? "" : undefined}
                  data-catchup={slot.catchUp > 0 ? "" : undefined}
                  style={
                    {
                      "--mark-weight": slot.count / peak,
                      "--flow-delay": `${delayMs.toFixed(0)}ms`,
                    } as CSSProperties
                  }
                >
                  <button type="button" className={styles.dayMark}>
                    <span className={styles.dayBar} aria-hidden="true" />
                    <span className={styles.srOnly}>
                      {slot.label} : {formatCount(slot.count)} leads
                    </span>
                  </button>
                  <span className={styles.dayHour} aria-hidden="true">
                    {pad(slot.startHour)}
                  </span>
                  {slot.count > 0 && (
                    <span className={styles.dayTooltip} aria-hidden="true">
                      <time>{slot.label}</time>
                      <strong>{formatCount(slot.count)} leads</strong>
                      {slot.catchUp > 0 && (
                        <em>
                          {formatCount(slot.catchUp)} traitement
                          {slot.catchUp > 1 ? "s" : ""} enchaîné
                          {slot.catchUp > 1 ? "s" : ""} rapidement
                        </em>
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          <div className={styles.dayWindows} aria-hidden="true">
            {WINDOWS.map((window) => (
              <span key={window.id}>{window.label}</span>
            ))}
          </div>

          {/*
            Sans cette mention, une file vidée d'un coup se lirait comme un pic
            d'activité. On énonce le FAIT observé, des traitements enchaînés en
            moins d'une seconde, sans en affirmer la cause : reprise du
            scénario, arrivée groupée depuis la source, les logs ne permettent
            pas de trancher.
          */}
          {insights.catchUpTotal > 0 && (
            <p className={styles.dayNotice}>
              {formatCount(insights.catchUpTotal)} traitement
              {insights.catchUpTotal > 1 ? "s" : ""} enchaîné
              {insights.catchUpTotal > 1 ? "s" : ""} en moins d'une seconde :
              leur tranche est celle du traitement, pas nécessairement celle de
              l'arrivée.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
