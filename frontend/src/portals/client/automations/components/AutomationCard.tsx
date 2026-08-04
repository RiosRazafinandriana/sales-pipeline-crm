import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import type { AutomationShowcase } from "../automationShowcase.types";
import { AutomationPipeline } from "./AutomationPipeline";
import styles from "../AutomationsListPage.module.css";

const STATUS_LABEL: Record<AutomationShowcase["status"], string> = {
  active: "Active",
  paused: "En pause",
  draft: "Brouillon",
};

type AutomationCardProps = {
  automation: AutomationShowcase;
};

export function AutomationCard({ automation }: AutomationCardProps) {
  return (
    <article
      className={styles.card}
      data-accent={automation.accent}
      data-status={automation.status}
    >
      <header className={styles.cardHeader}>
        <h3 className={styles.cardTitle}>{automation.name}</h3>
        <span className={styles.statusBadge}>
          <span className={styles.statusDot} aria-hidden="true" />
          {STATUS_LABEL[automation.status]}
        </span>
      </header>

      <p className={styles.cardSummary}>{automation.summary}</p>

      <div className={styles.cardPreview}>
        <AutomationPipeline
          graph={automation.graph}
          accent={automation.accent}
          insights={automation.pipelineInsights}
          outputKind={automation.outputKind}
          variant="preview"
        />
      </div>

      <dl className={styles.cardMetrics}>
        {automation.metrics.slice(0, 2).map((metric) => (
          <div key={metric.id} className={styles.cardMetric}>
            <dt>{metric.label}</dt>
            <dd data-tone={metric.tone ?? "neutral"}>{metric.value}</dd>
          </div>
        ))}
      </dl>

      {/*
        Un seul élément focusable, dont le ::after couvre toute la carte :
        la surface entière est cliquable sans imbriquer d'interactifs, et le
        clic milieu comme l'ouverture dans un nouvel onglet restent possibles.
      */}
      <Link className={styles.cardLink} to={`/client/automations/${automation.id}`}>
        Voir le traitement
        <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
      </Link>
    </article>
  );
}
