import { ArrowLeft, Bot, Zap } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { ScaleLoader } from "react-spinners";

import { useProject } from "@/app/providers/useProject";

import { useAutomationShowcaseDetail } from "./automationShowcase.source";
import { AutomationPipeline } from "./components/AutomationPipeline";
import styles from "./AutomationDetailPage.module.css";

const STATUS_LABEL = {
  active: "Active",
  paused: "En pause",
  draft: "Brouillon",
} as const;

export default function AutomationDetailPage() {
  const { automationId } = useParams<{ automationId: string }>();
  const { currentProject, loading: projectLoading } = useProject();
  const { data, isLoading, error } = useAutomationShowcaseDetail(
    currentProject?.id,
    automationId,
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
              Le défilement horizontal vit désormais dans le composant : la
              frise du jour doit rester lisible sur mobile, hors de ce scroll.
            */}
            <AutomationPipeline
              graph={data.graph}
              accent={data.accent}
              insights={data.pipelineInsights}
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
