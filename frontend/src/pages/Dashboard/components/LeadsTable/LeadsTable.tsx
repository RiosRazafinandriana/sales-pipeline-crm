import { useState, useEffect } from "react";
import { getLeadsCv } from "./leads.api";
import type { LeadCv } from "../../../../types/LeadsCv";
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
    status: cv.isQuoteSent ? "Devis envoyé" : "Nouveau lead",
    statusTone: cv.isQuoteSent ? "blue" : "warning",
    source: cv.platform === "fb" ? "Facebook Ads" : "Autre Source",
    sourceTone: cv.platform === "fb" ? "facebook" : "google",
    lastActivity: "Récemment", 
    avatar: cv.fullName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2), // Génère les initiales (ex: RR)
  };
}

export default function LeadsTable() {
  
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

 
  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);
        const rawLeads: LeadCv[] = await getLeadsCv();
        
        const adaptedLeads = rawLeads.map(adaptLeadCvToLead);
        
        setLeads(adaptedLeads);
      } catch (err) {
        console.error(err);
        setError("Impossible de charger les leads.");
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []); 

  if (loading) return <div className={styles.centered}>Chargement des leads...</div>;
  if (error) return <div className={styles.error}>{error}</div>;

  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <h2>Leads</h2>
          <span>{leads.length}</span>
        </div>
        <LeadsToolbar />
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

      {/* <LeadsPagination /> */}
    </section>
  );
}