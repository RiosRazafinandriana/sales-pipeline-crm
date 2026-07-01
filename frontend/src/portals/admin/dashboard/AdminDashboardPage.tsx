import styles from "@/portals/client/dashboard/ClientDashboardPage.module.css";

export default function AdminDashboardPage() {
  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Administration</h1>
          <p>Vue globale des clients, utilisateurs et permissions.</p>
        </div>
      </header>
    </section>
  );
}
