import { ArrowLeft, Bot, RefreshCw, Zap } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ScaleLoader } from "react-spinners";

import { useProject } from "@/app/providers/useProject";

import { clampDay, isIsoDay, type IsoDay } from "./automationShowcase.dates";
import {
  useAutomationShowcaseDetail,
  useShowcaseDayRange,
} from "./automationShowcase.source";
import { AutomationDaySelector } from "./components/AutomationDaySelector";
import { AutomationPipeline } from "./components/AutomationPipeline";
import styles from "./AutomationDetailPage.module.css";

const STATUS_LABEL = {
  active: "Active",
  paused: "En pause",
  draft: "Brouillon",
} as const;

/** Paramètre d'URL portant la journée affichée. */
const DAY_PARAM = "date";

const RELATIVE_FORMATTER = new Intl.RelativeTimeFormat("fr-FR", {
  numeric: "auto",
});

/**
 * Âge de la dernière synchronisation, en minutes ou en heures.
 *
 * Une durée relative plutôt qu'un horodatage : ce qui compte pour le lecteur
 * n'est pas l'heure du relevé mais son ancienneté.
 */
function formatSyncLabel(syncedAt: string): string {
  const minutes = Math.round((Date.now() - Date.parse(syncedAt)) / 60_000);

  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return RELATIVE_FORMATTER.format(-minutes, "minute");

  return RELATIVE_FORMATTER.format(-Math.round(minutes / 60), "hour");
}

export default function AutomationDetailPage() {
  const { automationId } = useParams<{ automationId: string }>();
  const { currentProject, loading: projectLoading } = useProject();
  const [searchParams, setSearchParams] = useSearchParams();
  const { earliest, latest, ready } = useShowcaseDayRange(currentProject?.id);

  /*
   * La journée vit dans l'URL, pas dans un état local : le lien reste
   * partageable, le rechargement et le retour arrière du navigateur retombent
   * sur la bonne journée. Une valeur absente, malformée ou hors bornes
   * retombe sur le jour courant plutôt que de vider la page.
   *
   * Le bornage attend que le serveur ait donné la profondeur d'historique :
   * appliqué à la plage de repli, il ramènerait toute date d'URL sur
   * aujourd'hui, donc une requête sur la mauvaise journée puis une seconde sur
   * la bonne.
   */
  const requestedDay = searchParams.get(DAY_PARAM);
  const day =
    requestedDay && isIsoDay(requestedDay)
      ? ready
        ? clampDay(requestedDay, earliest, latest)
        : requestedDay
      : latest;

  const selectDay = (next: IsoDay) => {
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous);

        // Le jour courant est l'état par défaut : il n'a pas à salir l'URL.
        if (next === latest) params.delete(DAY_PARAM);
        else params.set(DAY_PARAM, next);

        return params;
      },
      { replace: true },
    );
  };

  const { data, isLoading, error } = useAutomationShowcaseDetail(
    currentProject?.id,
    automationId,
    day,
  );

  const loading = projectLoading || isLoading;
  const notFound = Boolean(error) || !data;

  const inputNodes =
    data?.graph.layers.find((layer) => layer.role === "input")?.nodes ?? [];
  const outputNodes =
    data?.graph.layers.find((layer) => layer.role === "output")?.nodes ?? [];
  const hiddenLayers =
    data?.graph.layers.filter((layer) => layer.role === "hidden") ?? [];

  return (
    <section className={styles.page}>
      {loading && (
        <div className={styles.loaderOverlay}>
          <ScaleLoader color="var(--brand-gold)" />
        </div>
      )}

      <div className={loading ? styles.blurredContent : ""}>
        <div className={styles.contextBar}>
          <Link className={styles.backLink} to="/client/automations">
            <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
            Automatisations
          </Link>

          {currentProject && !notFound && (
            <AutomationDaySelector
              value={day}
              earliest={earliest}
              latest={latest}
              onChange={selectDay}
            />
          )}
        </div>

        {!loading && !currentProject && (
          <div className={styles.statePanel}>
            <Bot size={24} strokeWidth={1.6} aria-hidden="true" />
            <h2>Aucun projet sélectionné</h2>
            <p>
              Choisissez un projet dans la barre latérale pour afficher cette
              automatisation.
            </p>
          </div>
        )}

        {!loading && currentProject && notFound && (
          <div className={styles.statePanel}>
            <Bot size={24} strokeWidth={1.6} aria-hidden="true" />
            <h2>Automatisation introuvable</h2>
            <p>
              Cette automatisation n'existe pas ou n'est pas rattachée au projet
              en cours.
            </p>
            <Link className={styles.stateLink} to="/client/automations">
              Revenir à la liste
            </Link>
          </div>
        )}

        {!loading && data && (
          <>
            <header className={styles.header} data-accent={data.accent}>
              <div className={styles.headerMain}>
                <h1 className={styles.title}>{data.name}</h1>
                <p className={styles.description}>{data.description}</p>
                <p className={styles.trigger}>
                  <Zap size={13} strokeWidth={2} aria-hidden="true" />
                  Déclenchement : {data.trigger}
                </p>
              </div>

              <span className={styles.statusBadge} data-status={data.status}>
                <span className={styles.statusDot} aria-hidden="true" />
                {STATUS_LABEL[data.status]}
              </span>
            </header>

            <dl className={styles.metricGrid}>
              {data.metrics.map((metric) => (
                <div key={metric.id} className={styles.metric}>
                  <dt>{metric.label}</dt>
                  <dd data-tone={metric.tone ?? "neutral"}>{metric.value}</dd>
                </div>
              ))}
            </dl>

            {/*
              Les chiffres viennent des logs Make, relevés une fois par heure.
              Le taire laisserait croire à du temps réel et ferait passer pour
              un bug le lead qui vient d'arriver et n'est pas encore compté.
            */}
            {data.syncedAt && (
              <p className={styles.syncNotice}>
                <RefreshCw size={12} strokeWidth={2} aria-hidden="true" />
                Données synchronisées depuis Make {formatSyncLabel(data.syncedAt)}
              </p>
            )}

            {/*
              Le défilement horizontal vit désormais dans le composant : la
              frise du jour doit rester lisible sur mobile, hors de ce scroll.
            */}
            <AutomationPipeline
              graph={data.graph}
              accent={data.accent}
              insights={data.pipelineInsights}
              outputKind={data.outputKind}
            />

            {/*
              Le graphe est décoratif et masqué aux lecteurs d'écran : cette
              légende porte l'information réelle et sert aussi de repli quand
              les animations sont désactivées.
            */}
            <div className={styles.legend}>
              <h2 className={styles.legendTitle}>Déroulé du traitement</h2>

              <ol className={styles.legendList}>
                {inputNodes.map((node) => (
                  <li key={node.id} className={styles.legendItem}>
                    <span className={styles.legendStep}>Entrée</span>
                    <div>
                      <strong>{node.label}</strong>
                      {node.caption ? <p>{node.caption}</p> : null}
                    </div>
                  </li>
                ))}

                <li className={styles.legendItem}>
                  <span className={styles.legendStep}>Traitement</span>
                  <div>
                    <strong>
                      {hiddenLayers.map((layer) => layer.title).join(", ")}
                    </strong>
                    <p>
                      Les données du lead traversent {hiddenLayers.length}{" "}
                      couches de traitement successives avant de produire un
                      résultat.
                    </p>
                  </div>
                </li>

                {outputNodes.map((node) => (
                  <li
                    key={node.id}
                    className={styles.legendItem}
                    data-tone={node.tone ?? "neutral"}
                  >
                    <span className={styles.legendStep}>Sortie</span>
                    <div>
                      <strong>{node.label}</strong>
                      {node.caption ? <p>{node.caption}</p> : null}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
