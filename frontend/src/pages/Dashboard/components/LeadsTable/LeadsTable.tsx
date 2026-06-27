import { useState, useEffect } from "react";
import { getLeadsCv } from "./leads.api";

import type { LeadCv } from "../../../../types/LeadsCv";
import { getStatusLead } from "../../../../types/LeadsCv";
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

interface LeadsTableProps {
  onLoadingChange?: (loading: boolean) => void;
}

function getSource(platform: string): string {
  const sourceMapping: Record<string, string> = {
    fb: "Facebook Ads",
    ig: "Instagram Ads",
  };
  return sourceMapping[platform] || "Autre source";
}
export default function LeadsTable({ onLoadingChange }: LeadsTableProps) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState<string>("");
  const [qualificationFilter, setQualificationFilter] =
    useState<string>("Tous");

  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);
        onLoadingChange?.(true);

        const { leads: rawLeads, total } = await getLeadsCv(
          currentPage,
          pageSize,
        );

        const adaptedLeads = rawLeads.map(adaptLeadCvToLead);
        setLeads(adaptedLeads);
        setTotalItems(total);
      } catch (err) {
        console.error(err);
        setError("Impossible de charger les leads.");
      } finally {
        setLoading(false);
        onLoadingChange?.(false);
      }
    }

    fetchData();
  }, [currentPage, pageSize, onLoadingChange]);

  const filteredLeads = leads.filter((lead) => {
    const matchesStatus =
      qualificationFilter === "Tous" ||
      lead.qualification?.toLowerCase() === qualificationFilter.toLowerCase();

    const matchesSearch =
      lead.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.email.toLowerCase().includes(searchTerm.toLowerCase());

    return matchesStatus && matchesSearch;
  });

  if (loading) return null;

  if (error) return <div className={styles.error}>{error}</div>;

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
          qualificationFilter={qualificationFilter}
          onStatusChange={setQualificationFilter}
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
            {filteredLeads.map((lead) => (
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
