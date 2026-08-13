import {
  CalendarDays,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  FileSignature,
  FileX2,
  LoaderCircle,
  ShieldCheck,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { env } from "@/app/config/env";
import {
  downloadQuoteDocument,
  downloadPublicQuoteDocument,
  getCommercialQuotePreview,
  getPublicQuote,
  getQuoteDocumentFile,
  rejectPublicQuote,
} from "@/features/quotes/api/quote.api";
import { getSignatureState } from "@/features/quotes/api/signature.api";
import SignatureTunnel from "@/features/quotes/ui/signature/SignatureTunnel";
import { queryKeys } from "@/shared/api/queryKeys";
import styles from "./QuoteConsultationPage.module.css";

function formatMoney(value: number, currency: string): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date inconnue";
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
  }).format(date);
}

type QuoteConsultationPageProps = {
  mode?: "public" | "commercial-preview";
};

type DecisionMode = "signature" | "refusal" | null;

export default function QuoteConsultationPage({
  mode = "public",
}: QuoteConsultationPageProps) {
  const isCommercialPreview = mode === "commercial-preview";
  const { token, quoteId } = useParams<{
    token: string;
    quoteId: string;
  }>();
  const resourceId = isCommercialPreview ? quoteId : token;
  const queryClient = useQueryClient();
  const [decisionMode, setDecisionMode] = useState<DecisionMode>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [previewDocumentUrl, setPreviewDocumentUrl] = useState<string>();

  const quoteQuery = useQuery({
    queryKey: [
      isCommercialPreview ? "commercial-quote-preview" : "public-quote",
      resourceId,
    ],
    queryFn: () =>
      isCommercialPreview
        ? getCommercialQuotePreview(quoteId as string)
        : getPublicQuote(token as string),
    enabled: Boolean(resourceId),
  });

  const rejectMutation = useMutation({
    mutationFn: () => rejectPublicQuote(token as string, rejectReason.trim()),
    onSuccess: (data) => {
      queryClient.setQueryData(["public-quote", token], data);
      setDecisionMode(null);
    },
  });

  // Cet appel ouvre le processus de signature côté serveur. Il ne doit donc
  // avoir lieu qu'après une action explicite du client, jamais à l'ouverture
  // du document ni pendant une prévisualisation commerciale.
  const signatureQuery = useQuery({
    queryKey: queryKeys.publicQuotes.signature(token ?? ""),
    queryFn: () => getSignatureState(token as string),
    enabled:
      !isCommercialPreview &&
      Boolean(token) &&
      decisionMode === "signature",
  });

  const quote = quoteQuery.data;
  const previewDocumentQuery = useQuery({
    queryKey: ["commercial-quote-preview-document", quoteId, quote?.fileName],
    queryFn: () =>
      getQuoteDocumentFile({
        id: quoteId as string,
        fileName: quote?.fileName ?? "devis.pdf",
      }),
    enabled: isCommercialPreview && Boolean(quoteId && quote),
  });

  useEffect(() => {
    if (!previewDocumentQuery.data) return;

    const url = URL.createObjectURL(previewDocumentQuery.data);
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setPreviewDocumentUrl(url);
    });
    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [previewDocumentQuery.data]);

  useEffect(() => {
    if (!decisionMode) return;

    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !rejectMutation.isPending) {
        setDecisionMode(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [decisionMode, rejectMutation.isPending]);

  const activePreviewDocumentUrl = previewDocumentQuery.data
    ? previewDocumentUrl
    : undefined;

  const consultationState = useMemo(() => {
    if (!quote) return "";
    if (isCommercialPreview) return "Aperçu interne";
    if (quote.consultation.acceptedAt) return "Accepté";
    if (quote.consultation.rejectedAt) return "Refusé";
    return "Prêt à consulter";
  }, [isCommercialPreview, quote]);

  if (
    quoteQuery.isLoading ||
    (isCommercialPreview && Boolean(quote) && previewDocumentQuery.isLoading)
  ) {
    return (
      <main className={styles.page}>
        <div className={styles.centeredState}>
          <LoaderCircle size={22} className={styles.spinner} />
          <strong>Préparation du document…</strong>
          <span>Le devis sera disponible dans un instant.</span>
        </div>
      </main>
    );
  }

  if (
    quoteQuery.isError ||
    (isCommercialPreview && previewDocumentQuery.isError) ||
    !quote
  ) {
    return (
      <main className={styles.page}>
        <div className={`${styles.centeredState} ${styles.errorState}`}>
          <FileX2 size={24} />
          <strong>Document indisponible</strong>
          <span>
            {isCommercialPreview
              ? "La prévisualisation du devis ne peut pas être chargée."
              : "Ce lien de consultation est invalide ou a expiré."}
          </span>
        </div>
      </main>
    );
  }

  const isAccepted = Boolean(quote.consultation.acceptedAt);
  const isRejected = Boolean(quote.consultation.rejectedAt);
  const isFinal = isAccepted || isRejected;
  const publicDocumentPath =
    quote.documentUrl || `/api/public/quotes/${token}/document`;
  const publicDocumentUrl = /^https?:\/\//i.test(publicDocumentPath)
    ? publicDocumentPath
    : `${env.apiUrl.replace(/\/$/, "")}${
        publicDocumentPath.startsWith("/")
          ? publicDocumentPath
          : `/${publicDocumentPath}`
      }`;
  const documentUrl = isCommercialPreview
    ? activePreviewDocumentUrl
    : publicDocumentUrl;
  const viewerDocumentUrl = documentUrl
    ? `${documentUrl}${documentUrl.includes("#") ? "&" : "#"}zoom=100&page=1`
    : undefined;
  const recipientFirstName = quote.lead.name.trim().split(/\s+/)[0] || quote.lead.name;

  const downloadDocument = () => {
    if (isCommercialPreview) {
      void downloadQuoteDocument({ id: quote.id, fileName: quote.fileName });
      return;
    }
    void downloadPublicQuoteDocument(token as string);
  };

  return (
    <main className={styles.page} data-mode={mode} data-final={isFinal}>
      <div className={styles.shell}>
        <header className={styles.viewerHeader}>
          <div className={styles.welcomeBlock}>
            <span className={styles.documentIcon} aria-hidden="true">
              <FileCheck2 size={21} />
            </span>
            <div>
              <span className={styles.eyebrow}>Proposition commerciale</span>
              <h1>Devis {quote.number}</h1>
              <p>Préparé pour {recipientFirstName}</p>
            </div>
          </div>

          <div className={styles.heroMeta} aria-label="Informations du devis">
            <div className={styles.amountMeta}>
              <small>Total TTC</small>
              <strong>{formatMoney(quote.amountTtc, quote.currency)}</strong>
              <span>{formatMoney(quote.amountHt, quote.currency)} HT</span>
            </div>
            <span className={styles.metaDivider} aria-hidden="true" />
            <div className={styles.validityMeta}>
              <CalendarDays size={17} />
              <span>
                <small>Valable jusqu’au</small>
                <strong>{formatDate(quote.validUntil)}</strong>
              </span>
            </div>
          </div>

          <div className={styles.headerActions}>
            <span
              className={styles.statusPill}
              data-state={isAccepted ? "accepted" : isRejected ? "rejected" : "pending"}
            >
              {isAccepted && <CheckCircle2 size={14} />}
              {isRejected && <FileX2 size={14} />}
              {consultationState}
            </span>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={downloadDocument}
            >
              <Download size={16} />
              <span>Télécharger</span>
            </button>
            <a
              className={styles.secondaryButton}
              href={documentUrl ?? undefined}
              target="_blank"
              rel="noreferrer"
              aria-disabled={!documentUrl}
            >
              <ExternalLink size={16} />
              <span>Ouvrir</span>
            </a>
            {!isCommercialPreview && !isFinal && (
              <button
                type="button"
                className={styles.headerRefuseButton}
                onClick={() => setDecisionMode("refusal")}
              >
                Refuser
              </button>
            )}
            {!isCommercialPreview && !isRejected && (
              <button
                type="button"
                className={`${styles.primaryButton} ${styles.headerPrimaryButton}`}
                data-active={!isFinal}
                onClick={() => setDecisionMode("signature")}
              >
                <FileSignature size={17} />
                {isAccepted ? "Voir la signature" : "Signer le devis"}
              </button>
            )}
          </div>
        </header>

        <article className={styles.documentCard}>
          <div className={styles.pdfStage}>
            {viewerDocumentUrl ? (
              <iframe
                className={styles.pdfFrame}
                src={viewerDocumentUrl}
                title={`Devis ${quote.number}`}
                scrolling="yes"
                tabIndex={0}
              />
            ) : (
              <div className={styles.documentLoading}>
                <LoaderCircle size={20} className={styles.spinner} />
                Chargement du document…
              </div>
            )}
          </div>
        </article>

        {!isCommercialPreview && !isFinal && (
          <div className={styles.decisionDock} aria-label="Répondre au devis">
            <div className={styles.decisionCopy}>
              <ShieldCheck size={18} />
              <span>
                <strong>Prêt à donner votre réponse ?</strong>
                <small>Votre décision est sécurisée et enregistrée.</small>
              </span>
            </div>
            <button
              type="button"
              className={styles.refuseButton}
              onClick={() => setDecisionMode("refusal")}
            >
              Refuser
            </button>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => setDecisionMode("signature")}
            >
              <FileSignature size={17} />
              Signer le devis
            </button>
          </div>
        )}
      </div>

      {decisionMode && !isCommercialPreview && (
        <div className={styles.drawerLayer}>
          <button
            type="button"
            className={styles.drawerBackdrop}
            aria-label="Fermer le panneau"
            onClick={() => {
              if (!rejectMutation.isPending) setDecisionMode(null);
            }}
          />
          <section
            className={styles.decisionDrawer}
            role="dialog"
            aria-modal="true"
            aria-labelledby="decision-title"
          >
            <header className={styles.drawerHeader}>
              <div>
                <span className={styles.drawerEyebrow}>
                  {decisionMode === "signature" ? "Signature sécurisée" : "Votre décision"}
                </span>
                <h2 id="decision-title">
                  {decisionMode === "signature"
                    ? isAccepted
                      ? "Votre devis signé"
                      : "Signer le devis"
                    : "Refuser le devis"}
                </h2>
                <p>Devis {quote.number}</p>
              </div>
              <button
                type="button"
                className={styles.closeButton}
                aria-label="Fermer"
                disabled={rejectMutation.isPending}
                onClick={() => setDecisionMode(null)}
              >
                <X size={20} />
              </button>
            </header>

            <div className={styles.drawerBody}>
              {decisionMode === "signature" && (
                <>
                  {signatureQuery.isLoading && (
                    <div className={styles.drawerLoading}>
                      <LoaderCircle size={22} className={styles.spinner} />
                      <strong>Préparation de la signature…</strong>
                      <span>Nous sécurisons votre session.</span>
                    </div>
                  )}
                  {signatureQuery.isError && (
                    <div className={styles.drawerError} role="alert">
                      La signature ne peut pas être chargée. Fermez ce panneau puis réessayez.
                    </div>
                  )}
                  {signatureQuery.data && !isRejected && (
                    <SignatureTunnel token={token as string} state={signatureQuery.data} />
                  )}
                </>
              )}

              {decisionMode === "refusal" && !isFinal && (
                <div className={styles.refusalPanel}>
                  <span className={styles.refusalIcon} aria-hidden="true">
                    <FileX2 size={21} />
                  </span>
                  <div>
                    <h3>Confirmer votre refus</h3>
                    <p>
                      Indiquez brièvement votre motif. Il sera transmis à votre interlocuteur.
                    </p>
                  </div>
                  <label htmlFor="reject-reason">Motif du refus</label>
                  <textarea
                    id="reject-reason"
                    className={styles.textarea}
                    value={rejectReason}
                    onChange={(event) => setRejectReason(event.target.value)}
                    placeholder="Ex. Le budget ne correspond pas à nos besoins…"
                    disabled={rejectMutation.isPending}
                    autoFocus
                  />
                  {rejectMutation.isError && (
                    <div className={styles.drawerError} role="alert">
                      Le refus n’a pas pu être enregistré. Veuillez réessayer.
                    </div>
                  )}
                  <div className={styles.refusalActions}>
                    <button
                      type="button"
                      className={styles.cancelButton}
                      disabled={rejectMutation.isPending}
                      onClick={() => setDecisionMode(null)}
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      className={styles.dangerButton}
                      disabled={rejectMutation.isPending || rejectReason.trim().length < 5}
                      onClick={() => rejectMutation.mutate()}
                    >
                      {rejectMutation.isPending ? (
                        <LoaderCircle size={16} className={styles.spinner} />
                      ) : (
                        <FileX2 size={16} />
                      )}
                      Confirmer le refus
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
