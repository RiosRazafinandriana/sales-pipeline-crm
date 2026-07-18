import { useProject } from "@/app/providers/useProject";
import { useLeads } from "@/entities/lead/api/lead.queries";
import styles from "@/portals/client/dashboard/ClientDashboardPage.module.css";

export default function LeadsPage() {
  const { currentProject } = useProject();
  const { data, isLoading, error } = useLeads(currentProject?.id);

  if (isLoading) {
    return (
      <section className={styles.page}>
        <p>Chargement des leads...</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className={styles.page}>
        <p>Erreur lors du chargement des leads.</p>
      </section>
    );
  }

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Leads assignés</h1>
          <p>{data?.total ?? 0} leads disponibles sur le tenant courant.</p>
        </div>
      </header>
    </section>
  );
}
