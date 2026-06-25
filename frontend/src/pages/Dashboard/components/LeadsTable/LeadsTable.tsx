import LeadsPagination from "./LeadsPagination";
import LeadsRow, { type Lead } from "./LeadsRow";
import LeadsToolbar from "./LeadsToolbar";
import styles from "./LeadsTable.module.css";

const leads: Lead[] = [
  {
    name: "Sophie Martin",
    email: "sophie.martin@email.com",
    amount: "2 400 ",
    score: 5,
    qualification: "A relancer",
    status : "Nouveau lead",
    statusTone: "warning",
    source: "Facebook Ads",
    sourceTone: "facebook",
    lastActivity: "Il y a 10 min",
    avatar: "SM",
  },
  {
    name: "Julien Dubois",
    email: "julien.dubois@email.com",
    amount: "1 850 ",
    score: 4,
    qualification: "En cours",
    status : "Devis envoyé",
    statusTone: "blue",
    source: "Instagram Ads",
    sourceTone: "instagram",
    lastActivity: "Il y a 45 min",
    avatar: "JD",
  },
  {
    name: "Camille Bernard",
    email: "camille.bernard@email.com",
    amount: "3 200 ",
    score: 4,
    qualification: "Envoye",
    status : "Nouveau lead",
    statusTone: "purple",
    source: "Google Ads",
    sourceTone: "google",
    lastActivity: "Il y a 2 h",
    avatar: "CB",
  },
  {
    name: "Lucas Morel",
    email: "lucas.morel@email.com",
    amount: "2 100 ",
    score: 3,
    qualification: "Chaud",
    status : "Nouveau lead",
    statusTone: "danger",
    source: "Facebook Ads",
    sourceTone: "facebook",
    lastActivity: "Il y a 3 h",
    avatar: "LM",
  },
  {
    name: "Elodie Petit",
    email: "elodie.petit@email.com",
    amount: "1 200 ",
    score: 2,
    qualification: "Tiede",
    status : "Nouveau lead",
    statusTone: "warning",
    source: "Instagram Ads",
    sourceTone: "instagram",
    lastActivity: "Il y a 5 h",
    avatar: "EP",
  },
  {
    name: "Anthony Girard",
    email: "anthony.girard@email.com",
    amount: "950 ",
    score: 5,
    qualification: "Froid",
    status : "Nouveau lead",
    statusTone: "blue",
    source: "Google Ads",
    sourceTone: "google",
    lastActivity: "Hier a 18:20",
    avatar: "AG",
  },
];

export default function LeadsTable() {
  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <h2>Leads</h2>
          <span>248</span>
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

      <LeadsPagination />
    </section>
  );
}
