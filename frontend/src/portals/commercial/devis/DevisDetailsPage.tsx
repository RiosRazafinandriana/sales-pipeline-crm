import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  Copy,
  Download,
  ExternalLink,
  FilePenLine,
  FileText,
  LoaderCircle,
  Mail,
  UserRound,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useProject } from "@/app/providers/useProject";
import {
  downloadQuoteDocument,
  getCommercialQuotePublicLink,
} from "@/features/quotes/api/quote.api";
import { useCommercialQuote } from "@/features/quotes/api/quote.queries";
import { resolvePublicQuoteShareUrl } from "@/features/quotes/lib/publicQuoteUrl";
import { QuoteCreationDialog } from "@/features/quotes/ui/QuoteCreationDialog";
import styles from "./DevisDetailsPage.module.css";
import { useActionTreatmentLease } from "../dashboard/useActionTreatmentLease";

function formatMoney(value: number, currency: string) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency,
  }).format(value);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(new Date(value));
}

const STATUS_LABELS: Record<string, string> = {
  brouillon: "Brouillon",
  envoyé: "Envoyé",
  signé: "Signé",
  refusé: "Refusé",
  payé: "Payé",
};

export default function DevisDetailsPage() {
  const navigate = useNavigate();
  const { devisId } = useParams();
  const [searchParams] = useSearchParams();
  const { currentProject } = useProject();
  const quoteQuery = useCommercialQuote(currentProject?.id, devisId);
  const publicLinkQuery = useQuery({
    queryKey: ["commercial-quote-public-link", devisId],
    queryFn: () => getCommercialQuotePublicLink(devisId as string),
    enabled: Boolean(devisId),
  });
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [saved, setSaved] = useState(false);
  const treatmentMode = searchParams.get("treatmentMode");
  const treatmentLease = useActionTreatmentLease(
    searchParams.get("leadId"),
    treatmentMode === "manual" || treatmentMode === "action"
      ? treatmentMode
      : null,
    searchParams.get("treatmentAction"),
  );

  const quote = quoteQuery.data;
  const publicUrl = resolvePublicQuoteShareUrl(publicLinkQuery.data?.publicUrl);

  const copyPublicUrl = async () => {
    if (!publicUrl) return;
    await navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const download = async () => {
    if (!quote || downloading) return;
    setDownloading(true);
    try {
      await downloadQuoteDocument(quote);
    } finally {
      setDownloading(false);
    }
  };

  if (quoteQuery.isLoading) {
    return <div className={styles.state}><LoaderCircle className={styles.spinner} /> Chargement du devis…</div>;
  }

  if (quoteQuery.isError || !quote || !currentProject) {
    return (
      <div className={styles.state} role="alert">
        <AlertCircle />
        <strong>Impossible de charger ce devis.</strong>
        <button type="button" onClick={() => navigate(-1)}>Revenir en arrière</button>
      </div>
    );
  }

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={() => navigate(-1)} aria-label="Retour">
          <ArrowLeft size={18} />
        </button>
        <div className={styles.heading}>
          <span>Devis commercial</span>
          <div><h1>{quote.number}</h1><em data-status={quote.status}>{STATUS_LABELS[quote.status] ?? quote.status}</em></div>
          <p>{quote.lead.name} · créé le {formatDate(quote.createdAt)}</p>
        </div>
        <div className={styles.headerActions}>
          {quote.editable && quote.editor && (
            <button type="button" className={styles.editButton} onClick={() => setEditing(true)}>
              <FilePenLine size={16} /> Modifier le brouillon
            </button>
          )}
          <button type="button" onClick={download} disabled={downloading}>
            {downloading ? <LoaderCircle className={styles.spinner} size={16} /> : <Download size={16} />}
            Télécharger
          </button>
        </div>
      </header>

      {saved && <div className={styles.success}><Check size={16} /> Le devis et son PDF ont été mis à jour.</div>}

      <div className={styles.layout}>
        <main className={styles.main}>
          <section className={styles.linkCard}>
            <div className={styles.cardIcon}><ExternalLink size={20} /></div>
            <div className={styles.linkContent}>
              <span>Lien du devis en ligne</span>
              <strong>Prêt à être partagé avec le client</strong>
              {publicLinkQuery.isLoading ? (
                <p>Préparation du lien sécurisé…</p>
              ) : publicUrl ? (
                <div className={styles.urlRow}>
                  <input aria-label="Lien public du devis" readOnly value={publicUrl} onFocus={(event) => event.target.select()} />
                  <button type="button" onClick={copyPublicUrl}>
                    {copied ? <Check size={15} /> : <Copy size={15} />}
                    {copied ? "Copié" : "Copier"}
                  </button>
                </div>
              ) : (
                <p className={styles.linkError}>Le lien sécurisé n’est pas disponible.</p>
              )}
            </div>
            <a href={`/commercial/devis/${quote.id}/preview`} target="_blank" rel="noreferrer">
              <ExternalLink size={15} /> Prévisualiser comme le client
            </a>
          </section>

          <section className={styles.previewCard}>
            <div>
              <span>Aperçu complet</span>
              <h2>Contrôlez toutes les pages avant l’envoi</h2>
              <p>La prévisualisation commerciale n’enregistre pas une consultation client.</p>
            </div>
            <div className={styles.documentVisual}>
              <FileText size={46} />
              <strong>{quote.fileName}</strong>
              <small>PDF sécurisé · {quote.currency}</small>
            </div>
            <a href={`/commercial/devis/${quote.id}/preview`} target="_blank" rel="noreferrer">
              Ouvrir la prévisualisation <ExternalLink size={15} />
            </a>
          </section>
        </main>

        <aside className={styles.aside}>
          <section>
            <span>Montants</span>
            <dl>
              <div><dt>Total HT</dt><dd>{formatMoney(quote.amountHt, quote.currency)}</dd></div>
              <div><dt>TVA ({quote.taxRate} %)</dt><dd>{formatMoney(quote.amountTtc - quote.amountHt, quote.currency)}</dd></div>
              <div className={styles.total}><dt>Total TTC</dt><dd>{formatMoney(quote.amountTtc, quote.currency)}</dd></div>
            </dl>
          </section>
          <section>
            <span>Destinataire</span>
            <p><UserRound size={15} /> <strong>{quote.lead.name}</strong></p>
            <p><Mail size={15} /> {quote.lead.email || "Aucun e-mail"}</p>
          </section>
          <section>
            <span>Validité</span>
            <p><CalendarDays size={15} /> Jusqu’au {formatDate(quote.validUntil)}</p>
          </section>
          {!quote.editable && (
            <div className={styles.locked}>
              Ce devis n’est plus modifiable car il a déjà été envoyé.
            </div>
          )}
        </aside>
      </div>

      {editing && quote.editor && (
        <QuoteCreationDialog
          projectId={currentProject.id}
          lead={{ id: quote.lead.id ?? quote.id, name: quote.lead.name, email: quote.lead.email }}
          quote={quote}
          onClose={() => setEditing(false)}
          onCreated={() => {
            void treatmentLease.release();
            setEditing(false);
            setSaved(true);
            void quoteQuery.refetch();
          }}
        />
      )}
    </section>
  );
}
