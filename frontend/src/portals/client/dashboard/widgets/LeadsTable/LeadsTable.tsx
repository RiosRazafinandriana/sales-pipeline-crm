import { useEffect, useMemo, useState } from "react";
import { useProject } from "@/app/providers/useProject";
import LeadsPagination from "./LeadsPagination";
import LeadsRow, { type Lead } from "./LeadsRow";
import LeadsToolbar from "./LeadsToolbar";
import type { QualifiedLeadDashboard } from "./leads.api";
import { useQualifiedLeadsDashboard } from "./leads.queries";
import styles from "./LeadsTable.module.css";

function formatAmount(amount: number | null, currency: string | null): string {
  if (amount === null) return "-";

  const normalizedCurrency = currency?.trim().toUpperCase();
  if (normalizedCurrency?.length === 3) {
    try {
      return new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: normalizedCurrency,
        maximumFractionDigits: 2,
      }).format(amount);
    } catch {
      // La devise fournie par l'API n'est pas un code ISO pris en charge.
    }
  }

  const formattedAmount = amount.toLocaleString("fr-FR");
  return currency?.trim()
    ? `${formattedAmount} ${currency.trim()}`
    : formattedAmount;
}

function getSource(source: string): Pick<Lead, "source" | "sourceTone"> {
  const normalizedSource = source.trim().toLowerCase();

  if (["fb", "facebook", "facebook ads"].includes(normalizedSource)) {
    return { source: "Facebook Ads", sourceTone: "facebook" };
  }

  if (["ig", "instagram", "instagram ads"].includes(normalizedSource)) {
    return { source: "Instagram Ads", sourceTone: "instagram" };
  }

  if (["google", "google ads", "gads"].includes(normalizedSource)) {
    return { source: "Google Ads", sourceTone: "google" };
  }

  return {
    source: source.trim() || "Autre source",
    sourceTone: "google",
  };
}

function adaptQualifiedLeadToLead(qualifiedLead: QualifiedLeadDashboard): Lead {
  const source = getSource(qualifiedLead.source);
  const fullName = qualifiedLead.full_name || "Sans nom";

  return {
    name: fullName,
    email: qualifiedLead.email,
    amount: formatAmount(qualifiedLead.montant_ttc, qualifiedLead.devise),
    score: qualifiedLead.scoring,
    qualification: qualifiedLead.qualification_lead,
    status: qualifiedLead.devis_id ? "Devis envoyé" : "Nouveau lead",
    statusTone: qualifiedLead.devis_id ? "blue" : "warning",
    ...source,
    lastActivity: "-",
    avatar: fullName
      .split(" ")
      .map((namePart) => namePart[0])
      .join("")
      .toUpperCase()
      .slice(0, 2),
  };
}

interface LeadsTableProps {
  onLoadingChange?: (loading: boolean) => void;
}

export default function LeadsTable({ onLoadingChange }: LeadsTableProps) {
  const { currentProject } = useProject();
  const [searchTerm, setSearchTerm] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data, isLoading, error } = useQualifiedLeadsDashboard(
    currentProject?.id,
    currentPage,
    pageSize,
    appliedSearch || undefined,
  );

  const leads = useMemo(
    () => (data?.data ?? []).map(adaptQualifiedLeadToLead),
    [data?.data],
  );
  const totalItems = data?.total ?? 0;

  useEffect(() => {
    onLoadingChange?.(isLoading);
  }, [isLoading, onLoadingChange]);

  function applySearch() {
    setCurrentPage(1);
    setAppliedSearch(searchTerm.trim());
  }

  function clearSearch() {
    setSearchTerm("");
    setAppliedSearch("");
    setCurrentPage(1);
  }

  if (isLoading) return null;
  if (error) {
    return <div className={styles.error}>Impossible de charger les leads.</div>;
  }

  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <h2>Leads</h2>
          <span>{totalItems}</span>
        </div>

        <LeadsToolbar
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          onApply={applySearch}
          onClear={clearSearch}
        />
      </div>

      <div className={styles.tableShell}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Client / Prospect</th>
              <th>Montant potentiel</th>
              <th>Statut</th>
              <th>Score</th>
              <th>Qualification</th>
              <th>Source</th>
              <th>Dernière activité</th>
            </tr>
          </thead>

          <tbody>
            {leads.map((lead, index) => (
              <LeadsRow key={`${lead.email}-${index}`} lead={lead} />
            ))}
            {leads.length === 0 && (
              <tr>
                <td className={styles.emptyRow} colSpan={7}>
                  Aucun lead ne correspond à votre recherche.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <LeadsPagination
        currentPage={currentPage}
        pageSize={pageSize}
        totalItems={totalItems}
        onPageChange={setCurrentPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setCurrentPage(1);
        }}
      />
    </section>
  );
}
