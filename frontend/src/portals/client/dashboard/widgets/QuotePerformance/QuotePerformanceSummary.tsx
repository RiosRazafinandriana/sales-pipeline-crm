import { Clock3, TrendingUp } from "lucide-react";
import { useProject } from "@/app/providers/useProject";
import { useDashboardStats } from "@/entities/activity/api/activity.queries";
import styles from "./QuotePerformance.module.css";

function formatCurrency(value: number) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(value);
}

function ageInDays(value: string | null) {
  if (!value) return null;
  return Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000));
}

export default function QuotePerformanceSummary() {
  const { currentProject } = useProject();
  const { data, isLoading, error } = useDashboardStats(currentProject?.id);
  const performance = data?.quotePerformance;
  const conversion = performance?.conversion;
  const pending = performance?.pending;
  const oldestAge = ageInDays(pending?.oldestSentAt ?? null);

  if (isLoading) return <aside className={styles.summaryPanel}><p className={styles.state}>Chargement…</p></aside>;
  if (error || !performance) return <aside className={styles.summaryPanel}><p className={styles.state}>Statistiques indisponibles.</p></aside>;

  const evolution = conversion?.evolutionPercentage;

  return (
    <aside className={styles.summaryPanel}>
      <article className={styles.summaryCard}>
        <div className={styles.cardTitle}><span className={styles.icon}><TrendingUp size={15} /></span><span>Taux de transformation</span></div>
        <strong>{conversion?.currentRate === null ? "—" : `${conversion?.currentRate.toLocaleString("fr-FR")} %`}</strong>
        <p>{conversion?.signedCount} signé{conversion?.signedCount === 1 ? "" : "s"} sur {conversion?.sentCount} envoyé{conversion?.sentCount === 1 ? "" : "s"} ce mois</p>
        <span className={evolution != null && evolution < 0 ? styles.negative : styles.positive}>
          {evolution == null ? "Comparaison indisponible" : `${evolution > 0 ? "+" : ""}${evolution.toLocaleString("fr-FR")} pt vs mois précédent`}
        </span>
      </article>

      <article className={styles.summaryCard}>
        <div className={styles.cardTitle}><span className={styles.icon}><Clock3 size={15} /></span><span>En attente de réponse</span></div>
        <strong>{pending?.count ?? 0} devis</strong>
        <p>{formatCurrency(pending?.amount ?? 0)} en attente</p>
        <span className={styles.muted}>{oldestAge === null ? "Aucun devis en attente" : `Plus ancien : ${oldestAge} jour${oldestAge > 1 ? "s" : ""}`}</span>
      </article>
    </aside>
  );
}
