import { AlertCircle, ArrowRight, Mail, Phone, Users } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import { useProject } from "@/app/providers/useProject";
import { useLeads } from "@/entities/lead/api/lead.queries";
import type { LeadQualification } from "@/entities/lead/model/lead.types";
import { buildMailComposePath } from "@/features/mail-account/lib/mailRoutes";
import { BrowserCallRecorder } from "@/features/calling/BrowserCallRecorder";
import styles from "./LeadsPage.module.css";

const RingoverDialer = lazy(() =>
  import("@/features/calling/RingoverDialer").then((module) => ({
    default: module.RingoverDialer,
  })),
);

const qualificationLabels: Record<LeadQualification, string> = {
  chaud: "Chaud",
  tiede: "Tiède",
  froid: "Froid",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function formatAmount(value: number | undefined) {
  if (value == null) return "—";

  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(value);
}

export default function LeadsPage() {
  const { currentProject } = useProject();
  const { data, isLoading, error } = useLeads(currentProject?.id);
  const [ringoverContact, setRingoverContact] = useState<{
    leadId: string;
    name: string;
    phone: string;
  } | null>(null);

  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>Portefeuille commercial</span>
          <h1>Leads assignés</h1>
          <p>
            Retrouvez les prospects disponibles sur le projet actif et leurs
            informations essentielles.
          </p>
        </div>
        {!isLoading && !error && (
          <span className={styles.totalBadge}>
            <Users size={15} aria-hidden="true" />
            {data?.total ?? 0} leads
          </span>
        )}
      </header>

      {isLoading && (
        <div className={styles.statePanel} aria-live="polite">
          <span className={styles.loadingMark} aria-hidden="true" />
          <h2>Chargement des prospects</h2>
          <p>Nous préparons la liste du projet sélectionné.</p>
        </div>
      )}

      {error && (
        <div
          className={`${styles.statePanel} ${styles.errorState}`}
          role="alert"
        >
          <AlertCircle size={25} aria-hidden="true" />
          <h2>Les leads n’ont pas pu être chargés</h2>
          <p>Vérifiez la connexion puis réessayez dans quelques instants.</p>
        </div>
      )}

      {!isLoading && !error && data?.leads.length === 0 && (
        <div className={styles.statePanel}>
          <Users size={25} aria-hidden="true" />
          <h2>Aucun prospect sur ce projet</h2>
          <p>Les nouveaux leads assignés apparaîtront automatiquement ici.</p>
        </div>
      )}

      {!isLoading && !error && data && data.leads.length > 0 && (
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>Prospect</th>
                <th>Coordonnées</th>
                <th>Qualification</th>
                <th>Score</th>
                <th>Potentiel</th>
                <th>Responsable</th>
                <th aria-label="Action" />
              </tr>
            </thead>
            <tbody>
              {data.leads.map((lead) => (
                <tr key={lead.id}>
                  <td>
                    <div className={styles.identity}>
                      <span>{lead.fullName.slice(0, 2).toUpperCase()}</span>
                      <div>
                        <Link to={`/commercial/leads/${lead.id}`}>
                          {lead.fullName}
                        </Link>
                        <small>
                          {lead.platform || "Source inconnue"} ·{" "}
                          {formatDate(lead.createdAt)}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className={styles.contacts}>
                      {lead.email && (
                        <Link
                          to={buildMailComposePath({
                            to: lead.email,
                            name: lead.fullName,
                            leadId: lead.id,
                          })}
                        >
                          <Mail size={13} aria-hidden="true" />
                          {lead.email}
                        </Link>
                      )}
                      {lead.phone && (
                        <button
                          type="button"
                          aria-label={`Appeler ${lead.fullName}`}
                          onClick={() =>
                            setRingoverContact({
                              leadId: String(lead.id),
                              name: lead.fullName,
                              phone: lead.phone ?? "",
                            })
                          }
                        >
                          <Phone size={13} aria-hidden="true" />
                          {lead.phone}
                        </button>
                      )}
                    </div>
                  </td>
                  <td>
                    <span
                      className={`${styles.qualification} ${
                        styles[lead.qualification]
                      }`}
                    >
                      {qualificationLabels[lead.qualification]}
                    </span>
                  </td>
                  <td>
                    <strong className={styles.score}>{lead.scoring}</strong>
                    <span className={styles.scoreTotal}>/100</span>
                  </td>
                  <td className={styles.amount}>{formatAmount(lead.amount)}</td>
                  <td>
                    <span className={styles.owner}>
                      {lead.assignedTo ?? "Non attribué"}
                    </span>
                  </td>
                  <td>
                    <Link
                      className={styles.rowAction}
                      to={`/commercial/leads/${lead.id}`}
                      aria-label={`Ouvrir la fiche de ${lead.fullName}`}
                    >
                      <ArrowRight size={16} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {ringoverContact && (
        <Suspense fallback={null}>
          {currentProject?.callingMode === "browser_recording" ? (
            <BrowserCallRecorder
              leadId={ringoverContact.leadId}
              contactName={ringoverContact.name}
              phone={ringoverContact.phone}
              onCancel={() => setRingoverContact(null)}
              onFinished={() => setRingoverContact(null)}
            />
          ) : (
            <RingoverDialer
              contactName={ringoverContact.name}
              phone={ringoverContact.phone}
              onClose={() => setRingoverContact(null)}
            />
          )}
        </Suspense>
      )}
    </section>
  );
}
