import { useEffect, useMemo, useState } from "react";
import { useProject } from "@/app/providers/useProject";
import { useLeads } from "@/entities/lead/api/lead.queries";
import type { LeadCv } from "@/entities/lead/model/lead.types";
import { getStatusLead } from "@/entities/lead/lib/leadStatus";
import LeadsPagination from "./LeadsPagination";
import LeadsRow, { type Lead } from "./LeadsRow";
import LeadsToolbar from "./LeadsToolbar";
import styles from "./LeadsTable.module.css";

function adaptLeadCvToLead(cv: LeadCv): Lead {
  return {
    name: cv.fullName,
    email: cv.email,
    amount: `${cv.amount?.toLocaleString() ?? "-"}`,
    score: cv.scoring,
    qualification: cv.qualification,
    status: getStatusLead(cv),
    statusTone: cv.isQuoteSent ? "blue" : "warning",
    source: getSource(cv.platform),
    sourceTone: cv.platform === "fb" ? "facebook" : "google",
    lastActivity: "Récemment",
    avatar: cv.fullName
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2),
  };
}

function getSource(platform: string): string {
  const sourceMapping: Record<string, string> = {
    fb: "Facebook Ads",
    ig: "Instagram Ads",
  };
  return sourceMapping[platform] || "Autre source";
}

interface LeadsTableProps {
  onLoadingChange?: (loading: boolean) => void;
}

interface AppliedFilters {
  search: string;
  // qualificationFilter: string;
  minPrice: number | "";
  maxPrice: number | "";
  devisStatus: string;
}

export default function LeadsTable({ onLoadingChange }: LeadsTableProps) {
  const { currentProject } = useProject();
  const [searchTerm, setSearchTerm] = useState<string>("");
  // const [qualificationFilter, setQualificationFilter] =
  //   useState<string>("Tous");
  const [minPrice, setMinPrice] = useState<number | "">("");
  const [maxPrice, setMaxPrice] = useState<number | "">("");
  const [devisStatus, setDevisStatus] = useState<string>("Tous");

  const [applied, setApplied] = useState<AppliedFilters>({
    search: "",
    // qualificationFilter: "Tous",
    minPrice: "",
    maxPrice: "",
    devisStatus: "Tous",
  });

  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const { data, isLoading, error } = useLeads(
    currentProject?.id,
    currentPage,
    pageSize,
    {
      search: applied.search || undefined,
      minPrice: applied.minPrice,
      maxPrice: applied.maxPrice,
      devisStatus: applied.devisStatus,
    },
  );

  const leads = useMemo(
    () => (data?.leads ?? []).map(adaptLeadCvToLead),
    [data?.leads],
  );
  const totalItems = data?.total ?? 0;

  useEffect(() => {
    onLoadingChange?.(isLoading);
  }, [isLoading, onLoadingChange]);

  function applyFilters() {
    setCurrentPage(1);
    setApplied({
      search: searchTerm,
      // qualificationFilter,
      minPrice,
      maxPrice,
      devisStatus,
    });
  }

  function resetFilters() {
    setMinPrice("");
    setMaxPrice("");
    setDevisStatus("Tous");
    setApplied((prev) => ({
      ...prev,
      minPrice: "",
      maxPrice: "",
      devisStatus: "Tous",
    }));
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
          // qualificationFilter={qualificationFilter}
          // onStatusChange={setQualificationFilter}
          minPrice={minPrice}
          maxPrice={maxPrice}
          onMinPriceChange={setMinPrice}
          onMaxPriceChange={setMaxPrice}
          devisStatus={devisStatus}
          onDevisStatusChange={setDevisStatus}
          onApply={applyFilters}
          onReset={resetFilters}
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
              <th>Derniere activite</th>
            </tr>
          </thead>

          <tbody>
            {leads.map((lead) => (
              <LeadsRow key={lead.email} lead={lead} />
            ))}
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
