import {
  CalendarDays,
  Download,
  FileText,
  FilePlus2,
  LoaderCircle,
  Mail,
  MessageCircle,
  Mic,
  Pin,
  Phone,
  UserRoundCheck,
} from "lucide-react";
import type { CSSProperties, MouseEvent } from "react";
import { Link } from "react-router-dom";
import { buildMailComposePath } from "@/features/mail-account/lib/mailRoutes";
import type { CommercialLead } from "../commercialDashboard.types";
import styles from "../CommercialDashboardPage.module.css";

type LeadCardProps = {
  lead: CommercialLead;
  onOpen: (lead: CommercialLead) => void;
  onCall: (lead: CommercialLead) => void;
  onCreateQuote: (lead: CommercialLead) => void;
  onDownloadQuote: (lead: CommercialLead) => void;
  isDownloadingQuote?: boolean;
  justMoved?: boolean;
};

function formatArrivalDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date inconnue";
  }

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function LeadCard({
  lead,
  onOpen,
  onCall,
  onCreateQuote,
  onDownloadQuote,
  isDownloadingQuote,
  justMoved,
}: LeadCardProps) {
  const stopCardOpen = (event: MouseEvent<HTMLElement>) => {
    event.stopPropagation();
  };

  return (
    <article
      className={`${styles.leadCard} ${
        justMoved ? styles.leadCardJustMoved : ""
      }`}
      onClick={() => onOpen(lead)}
    >
      <div className={styles.leadCardHeader}>
        <button
          type="button"
          className={styles.leadIdentity}
          onClick={() => onOpen(lead)}
          aria-label={`Ouvrir la fiche de ${lead.company}`}
        >
          <span className={styles.leadIdentityCopy}>
            <strong>{lead.company}</strong>
            <small className={styles.leadArrivalDate}>
              <CalendarDays size={11} aria-hidden="true" />
              Arrivé le {formatArrivalDate(lead.createdAt)}
            </small>
          </span>
        </button>
        {lead.isPriority && (
          <span className={styles.leadStatus} title="Lead en priorité">
            En priorité
            <span aria-hidden="true" />
          </span>
        )}
      </div>

      {(lead.treatment || lead.appointmentAt || lead.comments.length > 0) && (
        <div className={styles.leadSignals} aria-label="Suivi de la fiche">
          {lead.treatment && (
            <span
              className={styles.treatmentSignal}
              title={`En traitement par ${lead.treatment.userName}`}
            >
              <UserRoundCheck size={13} aria-hidden="true" />
              {lead.treatment.userName}
            </span>
          )}
          {lead.appointmentAt && (
            <span
              className={styles.reminderSignal}
              title={`Rappel le ${formatArrivalDate(lead.appointmentAt)}`}
            >
              <Pin size={12} fill="currentColor" aria-hidden="true" />
              Rappel épinglé
            </span>
          )}
          {lead.comments.length > 0 && (
            <span
              className={styles.commentSignal}
              title={`${lead.comments.length} commentaire${lead.comments.length > 1 ? "s" : ""}`}
            >
              <MessageCircle size={12} aria-hidden="true" />
              {lead.comments.length}
            </span>
          )}
        </div>
      )}

      {lead.stage === "quote-preparation" && !lead.quote && (
        <button
          type="button"
          className={styles.createQuoteButton}
          onClick={(event) => {
            stopCardOpen(event);
            onCreateQuote(lead);
          }}
        >
          <FilePlus2 size={15} aria-hidden="true" />
          Créer le devis
        </button>
      )}

      {lead.quote && (
        <button
          type="button"
          className={styles.quoteAttachment}
          disabled={isDownloadingQuote}
          title={`Télécharger ${lead.quote.fileName}`}
          onClick={(event) => {
            stopCardOpen(event);
            onDownloadQuote(lead);
          }}
        >
          <span>
            <FileText size={15} aria-hidden="true" />
          </span>
          <span>
            <small>Devis attaché</small>
            <strong>{lead.quote.number}</strong>
          </span>
          {isDownloadingQuote ? (
            <LoaderCircle
              className={styles.quoteSpinner}
              size={15}
              aria-hidden="true"
            />
          ) : (
            <Download size={15} aria-hidden="true" />
          )}
        </button>
      )}

      <footer className={styles.leadCardFooter}>
        <span
          className={styles.scoreWrap}
          aria-label={`Score ${lead.score} sur 100`}
        >
          <span
            className={styles.scoreRing}
            style={
              { "--lead-score": `${lead.score * 3.6}deg` } as CSSProperties
            }
            aria-hidden="true"
          >
            <strong>{lead.score}</strong>
          </span>
          <span className={styles.scoreTotal}>/100</span>
        </span>

        <span className={styles.quickActions} aria-label="Actions rapides">
          <button
            type="button"
            className={`${styles.quickAction} ${
              lead.callCount > 0 ? styles.quickActionActive : ""
            }`}
            aria-label={`Appeler ${lead.company}`}
            title="Appeler avec Ringover"
            onClick={(event) => {
              stopCardOpen(event);
              onCall(lead);
            }}
          >
            <span className={styles.quickActionIcon}>
              <Phone size={17} />
              {lead.callCount > 0 && (
                <span className={styles.quickActionBadge}>
                  {lead.callCount}
                </span>
              )}
            </span>
          </button>
          <Link
            className={`${styles.quickAction} ${
              lead.messageCount > 0 ? styles.quickActionActive : ""
            }`}
            to={buildMailComposePath({
              to: lead.email,
              name: lead.company,
              leadId: lead.id,
            })}
            aria-label={`Écrire à ${lead.company}`}
            title="Envoyer un message"
            onClick={stopCardOpen}
          >
            <span className={styles.quickActionIcon}>
              <Mail size={17} />
              {lead.messageCount > 0 && (
                <span className={styles.quickActionBadge}>
                  {lead.messageCount}
                </span>
              )}
            </span>
          </Link>
          <button
            type="button"
            className={`${styles.quickAction} ${
              lead.appointmentAt ? styles.quickActionActive : ""
            }`}
            aria-label={`Ouvrir le calendrier de ${lead.company}`}
            title="Calendrier et rendez-vous"
            onClick={(event) => {
              stopCardOpen(event);
              onOpen(lead);
            }}
          >
            <span className={styles.quickActionIcon}>
              <CalendarDays size={17} />
              {lead.appointmentAt && (
                <span
                  className={`${styles.quickActionBadge} ${styles.quickActionDot}`}
                  aria-hidden="true"
                />
              )}
            </span>
          </button>
          <button
            type="button"
            className={`${styles.quickAction} ${
              lead.hasCallSummary ? styles.quickActionActive : ""
            }`}
            aria-label={`Ouvrir le résumé d’appel de ${lead.company}`}
            title="Résumé d’appel"
            onClick={(event) => {
              stopCardOpen(event);
              onOpen(lead);
            }}
          >
            <span className={styles.quickActionIcon}>
              <FileText size={17} />
              {lead.hasCallSummary && (
                <span
                  className={`${styles.quickActionBadge} ${styles.quickActionDot}`}
                  aria-hidden="true"
                />
              )}
            </span>
          </button>
          <button
            type="button"
            className={`${styles.quickAction} ${
              lead.hasCallRecording ? styles.quickActionActive : ""
            }`}
            aria-label={`Ouvrir l’enregistrement d’appel de ${lead.company}`}
            title="Enregistrement d’appel"
            onClick={(event) => {
              stopCardOpen(event);
              onOpen(lead);
            }}
          >
            <span className={styles.quickActionIcon}>
              <Mic size={17} />
              {lead.hasCallRecording && (
                <span
                  className={`${styles.quickActionBadge} ${styles.quickActionDot}`}
                  aria-hidden="true"
                />
              )}
            </span>
          </button>
        </span>
      </footer>
    </article>
  );
}
