import { Bot } from "lucide-react";
import { ScaleLoader } from "react-spinners";

import { useProject } from "@/app/providers/useProject";

import { useAutomationShowcaseList } from "./automationShowcase.source";
import { AutomationCard } from "./components/AutomationCard";
import styles from "./AutomationsListPage.module.css";

export default function AutomationsListPage() {
  const { currentProject, loading: projectLoading } = useProject();
  const { data, isLoading, error } = useAutomationShowcaseList(
    currentProject?.id,
  );

  const loading = projectLoading || isLoading;
  const hasError = Boolean(error);

  return (
    <section className={styles.page}>
      {loading && (
        <div className={styles.loaderOverlay}>
          <ScaleLoader color="var(--brand-gold)" />
        </div>
      )}

      <div className={loading ? styles.blurredContent : ""}>
        <div className={styles.contextBar}>
          <div>
            <span>Orchestration</span>
            <p>
              Les traitements automatisés appliqués aux leads
              {currentProject ? ` de ${currentProject.name}` : ""}.
            </p>
          </div>

          {data && data.length > 0 && (
            <span className={styles.counter}>
              {data.length} automatisation{data.length > 1 ? "s" : ""}
            </span>
          )}
        </div>

        {!loading && !currentProject && (
          <div className={styles.statePanel}>
            <Bot size={24} strokeWidth={1.6} aria-hidden="true" />
            <h2>Aucun projet sélectionné</h2>
            <p>
              Choisissez un projet dans la barre latérale pour afficher ses
              automatisations.
            </p>
          </div>
        )}

        {!loading && currentProject && hasError && (
          <div className={styles.statePanel}>
            <Bot size={24} strokeWidth={1.6} aria-hidden="true" />
            <h2>Chargement impossible</h2>
            <p>Impossible de charger les automatisations de ce projet.</p>
          </div>
        )}

        {!loading && currentProject && !hasError && data?.length === 0 && (
          <div className={styles.statePanel}>
            <Bot size={24} strokeWidth={1.6} aria-hidden="true" />
            <h2>Aucune automatisation configurée</h2>
            <p>
              Les scénarios rattachés à ce projet apparaîtront ici dès leur mise
              en service.
            </p>
          </div>
        )}

        {!loading && !hasError && data && data.length > 0 && (
          <div className={styles.cardGrid}>
            {data.map((automation) => (
              <AutomationCard key={automation.id} automation={automation} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
