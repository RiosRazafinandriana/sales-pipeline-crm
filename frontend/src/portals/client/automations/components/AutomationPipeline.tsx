import { Cog } from "lucide-react";
import { useMemo, type CSSProperties } from "react";

import type {
  AutomationAccent,
  AutomationGraph,
  AutomationPipelineBatch,
  AutomationPipelineDay,
  AutomationPipelineInsights,
} from "../automationShowcase.types";
import styles from "./AutomationPipeline.module.css";

type AutomationPipelineProps = {
  graph: AutomationGraph;
  accent: AutomationAccent;
  insights: AutomationPipelineInsights;
  variant?: "full" | "preview";
};

type FlowPath = {
  id: string;
  direction: "incoming" | "outgoing";
  path: string;
  /** Fraction du cycle. Les voies annexes restent calées sur le rythme des lots. */
  delayRatio: number;
};

/**
 * Durée d'un tour complet du couloir. Le trajet occupe la moitié du cycle
 * (voir `batchTravel` dans le CSS : les pourcentages d'une keyframe ne peuvent
 * pas être des variables, ce rapport est donc figé).
 *
 * Conséquence assumée : quand la journée compte peu de lots, c'est la DENSITÉ
 * qui baisse, jamais la vitesse. Raccourcir le cycle accélérerait mécaniquement
 * le trajet et reprendrait le défaut que cette version corrige.
 */
const FLOW_CYCLE_MS = 18_000;

/** Nombre de lots mis en circulation. La frise, elle, les montre tous. */
const FLOW_SLOTS = 6;

const FLOW_PATHS: FlowPath[] = [
  {
    id: "incoming-upper",
    direction: "incoming",
    path: "M 208 174 C 302 174 352 132 454 150",
    delayRatio: 0,
  },
  {
    id: "incoming-lower",
    direction: "incoming",
    path: "M 208 266 C 302 266 352 308 454 290",
    delayRatio: 0.25,
  },
  {
    id: "outgoing-upper",
    direction: "outgoing",
    path: "M 704 150 C 798 126 858 166 992 178",
    delayRatio: 0.125,
  },
  {
    id: "outgoing-lower",
    direction: "outgoing",
    path: "M 704 290 C 798 314 858 274 992 262",
    delayRatio: 0.375,
  },
];

/**
 * Rails centraux. Ils ne portent plus de tiret animé : ce couloir appartient
 * aux lots réels, et un paquet anonyme qui doublerait une étiquette nommée
 * recréerait la confusion que cette version supprime.
 */
const CENTER_RAILS = [
  "M 208 220 C 302 220 358 220 454 220",
  "M 704 220 C 802 220 884 220 992 220",
];

type TimelineMark = {
  batch: AutomationPipelineBatch;
  offsetPct: number;
  weight: number;
  align: "start" | "center" | "end";
};

type TimelineTick = {
  key: string;
  offsetPct: number;
  label: string;
  major: boolean;
};

const HOUR_MS = 3_600_000;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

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

function buildMarks(
  batches: AutomationPipelineBatch[],
  day: AutomationPipelineDay,
): TimelineMark[] {
  const start = Date.parse(day.startsAt);
  const span = Math.max(1, Date.parse(day.endsAt) - start);
  const peak = Math.max(1, ...batches.map((item) => item.count));

  return batches.map((batch) => {
    const offsetPct = clamp(
      ((Date.parse(batch.receivedAt) - start) / span) * 100,
      0,
      100,
    );

    return {
      batch,
      offsetPct,
      weight: batch.count / peak,
      // Décalage des info-bulles en bord de piste, sans mesure au runtime.
      align: offsetPct < 12 ? "start" : offsetPct > 88 ? "end" : "center",
    };
  });
}

function buildTicks(
  day: AutomationPipelineDay,
  formatter: Intl.DateTimeFormat,
): TimelineTick[] {
  const start = Date.parse(day.startsAt);
  const end = Date.parse(day.endsAt);
  const span = Math.max(1, end - start);
  const stepMs = span > 8 * HOUR_MS ? 2 * HOUR_MS : HOUR_MS;

  const ticks: TimelineTick[] = [];
  const first = Math.ceil(start / HOUR_MS) * HOUR_MS;

  for (let time = first; time <= end; time += stepMs) {
    ticks.push({
      key: String(time),
      offsetPct: clamp(((time - start) / span) * 100, 0, 100),
      label: formatter.format(new Date(time)),
      major: false,
    });
  }

  // Sous 700px, seuls les ticks majeurs restent affichés (filtrage CSS).
  const majorStep = Math.max(1, Math.ceil(ticks.length / 3));

  return ticks.map((tick, index) => ({
    ...tick,
    major: index % majorStep === 0 || index === ticks.length - 1,
  }));
}

function DatabaseNode({
  label,
  caption,
  side,
  variant,
  metricValue,
  metricLabel,
  eventLabel,
  eventTime,
  batches,
  formatter,
}: {
  label: string;
  caption: string;
  side: "source" | "qualified";
  variant: "full" | "preview";
  metricValue: string;
  metricLabel: string;
  eventLabel: string;
  eventTime: string;
  batches?: AutomationPipelineBatch[];
  formatter: Intl.DateTimeFormat;
}) {
  const isPreview = variant === "preview";
  // `batches` est trié du plus ancien au plus récent : les derniers lots sont
  // donc en fin de tableau, et on les remet en tête pour l'affichage.
  const latest = batches ? batches.slice(-3).reverse() : [];

  return (
    <div className={styles.databaseNode} data-side={side}>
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
          <span className={styles.databaseEyebrow}>
            {side === "source" ? "Base source" : "Base qualifiée"}
          </span>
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
        <div className={styles.databaseBatches} aria-label="Derniers lots entrants">
          <span className={styles.databaseBatchesTitle}>Derniers lots</span>
          <div className={styles.databaseBatchList}>
            {latest.map((batch) => (
              <span key={batch.id} className={styles.databaseBatch}>
                <time dateTime={batch.receivedAt}>
                  {formatter.format(new Date(batch.receivedAt))}
                </time>
                <strong>{formatCount(batch.count)}</strong>
                {batch.source && <small>{batch.source}</small>}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function AutomationPipeline({
  graph,
  accent,
  insights,
  variant = "full",
}: AutomationPipelineProps) {
  const isPreview = variant === "preview";
  const { day, batches } = insights;

  // Le fuseau du projet, pas celui du lecteur : la journée affichée est celle
  // des données. Les positions, elles, se calculent en époque et sont donc
  // indépendantes du fuseau.
  const formatter = useMemo(
    () =>
      new Intl.DateTimeFormat("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: day.timeZone,
      }),
    [day.timeZone],
  );

  const marks = useMemo(() => buildMarks(batches, day), [batches, day]);
  const ticks = useMemo(() => buildTicks(day, formatter), [day, formatter]);

  /**
   * Délais négatifs : chaque paquet est placé à sa phase dès la première frame,
   * le régime permanent est donc établi au montage sans code d'amorçage. Le lot
   * le plus ancien est le plus avancé dans le couloir, ce qui rend la boucle
   * sans couture par construction.
   */
  const packets = useMemo(() => {
    if (batches.length === 0) return [];

    const flowing = isPreview ? batches.slice(-1) : batches.slice(-FLOW_SLOTS);
    const step = FLOW_CYCLE_MS / flowing.length;

    return flowing.map((batch, index) => ({
      batch,
      delayMs: -(flowing.length - 1 - index) * step,
    }));
  }, [batches, isPreview]);

  const flowDelays = useMemo(
    () => new Map(packets.map((packet) => [packet.batch.id, packet.delayMs])),
    [packets],
  );

  const inputNodes = getLayerNodes(graph, "input");
  const outputNodes = getLayerNodes(graph, "output");

  if (inputNodes.length === 0 || outputNodes.length === 0) return null;

  const processingLabels = getProcessingLabels(graph);
  const inputNode = inputNodes[0];
  const outputLayer = graph.layers.find((layer) => layer.role === "output");
  const outputTitle =
    outputLayer?.title === "Qualification"
      ? "Leads qualifiés"
      : outputLayer?.title ?? "Résultats traités";
  const outputCaption =
    outputNodes.length > 1
      ? `${outputNodes.length} segments prêts à l'emploi`
      : outputNodes[0].caption ?? "Données prêtes à l'emploi";
  const rails = isPreview ? CENTER_RAILS : [...CENTER_RAILS];
  const latestBatch = batches.at(-1);
  const dayTotal = batches.reduce((total, item) => total + item.count, 0);

  return (
    <div
      className={styles.pipeline}
      data-accent={accent}
      data-variant={variant}
      style={{ "--flow-cycle": `${FLOW_CYCLE_MS}ms` } as CSSProperties}
    >
      <div className={styles.stageScroll}>
        <div className={styles.stageInner}>
          <div
            className={styles.stage}
            style={
              { "--pipeline-ratio": isPreview ? "3.2" : "2.55" } as CSSProperties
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
              {!isPreview && "Activation"}
            </div>

            <svg
              className={styles.flowCanvas}
              viewBox="0 0 1200 440"
              preserveAspectRatio="none"
              aria-hidden="true"
              focusable="false"
            >
              {rails.map((path) => (
                <path key={path} className={styles.flowRail} d={path} />
              ))}

              {!isPreview &&
                FLOW_PATHS.map((flow) => (
                  <g key={flow.id} className={styles.flowGroup} data-direction={flow.direction}>
                    <path className={styles.flowRail} d={flow.path} />
                    <path
                      className={styles.flowTrail}
                      d={flow.path}
                      style={
                        {
                          "--flow-delay": `${flow.delayRatio * FLOW_CYCLE_MS}ms`,
                        } as CSSProperties
                      }
                    />
                    <path
                      className={styles.flowPacket}
                      d={flow.path}
                      style={
                        {
                          "--flow-delay": `${flow.delayRatio * FLOW_CYCLE_MS}ms`,
                        } as CSSProperties
                      }
                    />
                  </g>
                ))}
            </svg>

            {/*
              Les paquets dupliquent la frise, qui porte seule l'information
              accessible : les exposer produirait une double annonce dans deux
              ordres contradictoires.
            */}
            {packets.length > 0 && (
              <div className={styles.batchLane} aria-hidden="true">
                {packets.map(({ batch, delayMs }) => (
                  <div
                    key={batch.id}
                    className={styles.batchCarrier}
                    style={{ "--flow-delay": `${Math.round(delayMs)}ms` } as CSSProperties}
                  >
                    <div className={styles.batchPacket}>
                      <time dateTime={batch.receivedAt}>
                        {formatter.format(new Date(batch.receivedAt))}
                      </time>
                      <strong>{formatCount(batch.count)}</strong>
                      <span>leads</span>
                      {batch.source && <small>{batch.source}</small>}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Repli affiché uniquement quand les animations sont coupées. */}
            {!isPreview && latestBatch && (
              <div className={styles.restingBatch}>
                <span>Dernier lot</span>
                <strong>{formatCount(latestBatch.count)} leads</strong>
                <time dateTime={latestBatch.receivedAt}>
                  {formatter.format(new Date(latestBatch.receivedAt))}
                </time>
              </div>
            )}

            <div className={styles.sourcePosition}>
              <DatabaseNode
                label={inputNode.label ?? "Leads entrants"}
                caption={inputNode.caption ?? "Formulaire, appel, import"}
                side="source"
                variant={variant}
                metricValue={formatCount(insights.sourceTotal)}
                metricLabel={`leads ${insights.sourcePeriod}`}
                eventLabel="Dernière entrée"
                eventTime={insights.lastEntryAt}
                batches={batches}
                formatter={formatter}
              />
            </div>

            <div className={styles.processingPosition}>
              <div className={styles.gearCluster} aria-hidden="true">
                <Cog className={styles.gearLarge} strokeWidth={1.25} />
                <Cog className={styles.gearSmall} strokeWidth={1.35} />
                <span className={styles.processingCore} />
              </div>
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
                      {processingLabels.length || 3} étapes ·{" "}
                      {insights.processingThroughput}
                    </small>
                  </div>
                  <em>{insights.processingDuration}</em>
                </div>
              )}
            </div>

            <div className={styles.qualifiedPosition}>
              <DatabaseNode
                label={outputTitle}
                caption={outputCaption}
                side="qualified"
                variant={variant}
                metricValue={formatCount(insights.outputTotal)}
                metricLabel={`leads · ${insights.outputRate}`}
                eventLabel="Dernière sortie"
                eventTime={insights.lastOutputAt}
                formatter={formatter}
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

      {/*
        La frise doit sortir du MÊME rendu que le pipeline : un montage différé
        (état, Suspense, IntersectionObserver) désynchroniserait les animations,
        qui ne partagent une horloge que si elles démarrent sur la même frame.
      */}
      {!isPreview && marks.length > 0 && (
        <div className={styles.dayTimeline}>
          <div className={styles.dayTimelineHead}>
            <span>Lots reçus aujourd'hui</span>
            <strong>
              {marks.length} lots · {formatCount(dayTotal)} leads
            </strong>
          </div>

          <ol className={styles.dayTrack} aria-label="Lots de leads reçus aujourd'hui">
            {marks.map(({ batch, offsetPct, weight, align }) => {
              const delayMs = flowDelays.get(batch.id);

              return (
                <li
                  key={batch.id}
                  className={styles.dayItem}
                  data-align={align}
                  data-flowing={delayMs === undefined ? undefined : true}
                  style={
                    {
                      "--mark-offset": `${offsetPct}%`,
                      "--mark-weight": weight,
                      ...(delayMs !== undefined && {
                        "--flow-delay": `${Math.round(delayMs)}ms`,
                      }),
                    } as CSSProperties
                  }
                >
                  <button type="button" className={styles.dayMark}>
                    <span className={styles.dayBar} aria-hidden="true" />
                    <span className={styles.srOnly}>
                      {formatter.format(new Date(batch.receivedAt))} —{" "}
                      {formatCount(batch.count)} leads
                      {batch.source ? ` — ${batch.source}` : ""}
                    </span>
                  </button>
                  <span className={styles.dayTooltip} aria-hidden="true">
                    <time dateTime={batch.receivedAt}>
                      {formatter.format(new Date(batch.receivedAt))}
                    </time>
                    <strong>{formatCount(batch.count)} leads</strong>
                    {batch.source && <small>{batch.source}</small>}
                  </span>
                </li>
              );
            })}
          </ol>

          <div className={styles.dayAxis} aria-hidden="true">
            {ticks.map((tick) => (
              <span
                key={tick.key}
                data-major={tick.major || undefined}
                style={{ "--tick-offset": `${tick.offsetPct}%` } as CSSProperties}
              >
                {tick.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
