import {
  CalendarDays,
  CheckCircle2,
  Download,
  Eye,
  ExternalLink,
  FileCheck2,
  FileX2,
  LoaderCircle,
  ShieldCheck,
  UserRound,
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
    dateStyle: "full",
    timeStyle: "short",
  }).format(date);
}

type QuoteConsultationPageProps = {
  mode?: "public" | "commercial-preview";
};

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
    mutationFn: () => rejectPublicQuote(token as string, rejectReason),
    onSuccess: (data) => {
      queryClient.setQueryData(["public-quote", token], data);
    },
  });

  // Le processus de signature est ouvert côté serveur à la première
  // consultation : il n'est donc chargé que sur le parcours client réel, jamais
  // en prévisualisation commerciale, qui ne doit rien enregistrer.
  const signatureQuery = useQuery({
    queryKey: queryKeys.publicQuotes.signature(token ?? ""),
    queryFn: () => getSignatureState(token as string),
    enabled: !isCommercialPreview && Boolean(token),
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
    if (!previewDocumentQuery.data) {
      setPreviewDocumentUrl(undefined);
      return;
    }

    const url = URL.createObjectURL(previewDocumentQuery.data);
    setPreviewDocumentUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [previewDocumentQuery.data]);

  const consultationState = useMemo(() => {
    if (!quote) return "";
    if (isCommercialPreview) return "Prévisualisation commerciale";
    if (quote.consultation.acceptedAt) return "Devis accepté";
    if (quote.consultation.rejectedAt) return "Devis refusé";
    return "En attente de décision";
  }, [isCommercialPreview, quote]);

  if (
    quoteQuery.isLoading ||
    (isCommercialPreview && Boolean(quote) && previewDocumentQuery.isLoading)
  ) {
    return (
      <main className={styles.page}>
          <div className={styles.shell}>
            <div className={styles.mutedBox}>
            <LoaderCircle size={20} className={styles.spinner} />
            Chargement du devis…
          </div>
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
        <div className={styles.shell}>
          <div className={styles.error}>
            {isCommercialPreview
              ? "La prévisualisation du devis est indisponible."
              : "Le lien de consultation est invalide ou expiré."}
          </div>
        </div>
      </main>
    );
  }

  const isFinal = Boolean(
    quote.consultation.acceptedAt || quote.consultation.rejectedAt,
  );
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
    ? previewDocumentUrl
    : publicDocumentUrl;

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topbar}>
          <div className={styles.brandMark}>MF</div>
          <div className={styles.topbarCopy}>
            <span className={styles.eyebrow}>
              {isCommercialPreview
                ? "Monetiq Flow · Prévisualisation interne"
                : "Monetiq Flow · Espace client"}
            </span>
            <h1>Votre proposition commerciale</h1>
            <p>
              Devis {quote.number} · {isCommercialPreview
                ? "Vérifiez le rendu avant de partager le lien client."
                : "Consultez le document et donnez votre réponse."}
            </p>
          </div>
          <div className={styles.statusPill}>{consultationState}</div>
        </header>

        {isCommercialPreview && (
          <div className={styles.previewBanner} role="status">
            <Eye size={17} />
            <div>
              <strong>Mode prévisualisation commerciale</strong>
              <span>
                Cette ouverture n’est pas comptabilisée comme une consultation client.
              </span>
            </div>
          </div>
        )}

        <section className={styles.workspace}>
          <article className={styles.documentCard}>
            <div className={styles.documentToolbar}>
              <div>
                <span className={styles.toolbarEyebrow}>Document officiel</span>
                <strong>Devis {quote.number}</strong>
              </div>
              <a
                className={styles.openDocument}
                href={documentUrl ?? undefined}
                target="_blank"
                rel="noreferrer"
                aria-disabled={!documentUrl}
              >
                <ExternalLink size={15} />
                Ouvrir le PDF
              </a>
            </div>
            <div className={styles.pdfStage}>
              {documentUrl ? (
                <iframe
                  className={styles.pdfFrame}
                  src={documentUrl}
                  title={`Aperçu du devis ${quote.number}`}
                />
              ) : (
                <div className={styles.documentLoading}>
                  <LoaderCircle size={20} className={styles.spinner} />
                  Chargement du document…
                </div>
              )}
              <div className={styles.pdfTrustNote}>
                <ShieldCheck size={15} />
                Document accessible via un lien sécurisé
              </div>
            </div>
          </article>

          <aside className={styles.actionRail}>
            <section className={styles.clientPanel}>
              <span className={styles.panelEyebrow}>Destinataire</span>
              <div className={styles.clientIdentity}>
                <span className={styles.clientAvatar}>
                  <UserRound size={18} />
                </span>
                <div>
                  <strong>{quote.lead.name}</strong>
                  <span>{quote.lead.email}</span>
                  {quote.lead.phone && <span>{quote.lead.phone}</span>}
                </div>
              </div>
            </section>

            <section className={styles.amountPanel}>
              <span className={styles.panelEyebrow}>Montant total TTC</span>
              <strong>{formatMoney(quote.amountTtc, quote.currency)}</strong>
              <span>Base HT {formatMoney(quote.amountHt, quote.currency)} · TVA {quote.taxRate}%</span>
            </section>

            <section className={styles.metaPanel}>
              <div>
                <CalendarDays size={15} />
                <span>
                  <small>Valide jusqu’au</small>
                  <strong>{formatDate(quote.validUntil)}</strong>
                </span>
              </div>
              <div>
                <FileCheck2 size={15} />
                <span>
                  <small>Généré le</small>
                  <strong>{formatDate(quote.createdAt)}</strong>
                </span>
              </div>
            </section>

            {isCommercialPreview ? (
              <section className={`${styles.decisionPanel} ${styles.previewPanel}`}>
                <Eye size={20} />
                <div>
                  <span className={styles.panelEyebrow}>Aperçu interne</span>
                  <h2>Actions client désactivées</h2>
                  <p className={styles.panelDescription}>
                    Utilisez le lien public copié depuis la fiche pour tester le véritable parcours client.
                  </p>
                </div>
              </section>
            ) : (
              <>
                {/* Le tunnel reste monté après la signature : c'est lui qui
                    porte l'écran de confirmation et l'accès au devis signé et
                    au dossier de preuve. Il ne disparaît qu'en cas de refus,
                    seul cas où plus rien n'est à signer. */}
                {signatureQuery.data && !quote.consultation.rejectedAt && (
                  <SignatureTunnel
                    token={token as string}
                    state={signatureQuery.data}
                  />
                )}

                {/* Le refus n'a plus de sens une fois le devis signé. */}
                {!isFinal && (
                  <section className={styles.decisionPanel}>
                    <div className={styles.panelHeading}>
                      <div>
                        <span className={styles.panelEyebrow}>
                          Autre réponse
                        </span>
                        <h2>Vous préférez refuser ?</h2>
                      </div>
                      <ShieldCheck size={20} />
                    </div>
                    <p className={styles.panelDescription}>
                      Votre refus sera enregistré immédiatement et transmis à
                      l’équipe commerciale.
                    </p>

                    <div className={styles.refusalBlock}>
                      <div className={styles.field}>
                        <label htmlFor="reject-reason">Motif du refus</label>
                        <textarea
                          id="reject-reason"
                          className={styles.textarea}
                          value={rejectReason}
                          onChange={(event) =>
                            setRejectReason(event.target.value)
                          }
                          placeholder="Indiquez le motif de votre refus…"
                          disabled={rejectMutation.isPending}
                        />
                      </div>
                      <button
                        type="button"
                        className={styles.dangerButton}
                        disabled={
                          rejectMutation.isPending ||
                          rejectReason.trim().length < 5
                        }
                        onClick={() => rejectMutation.mutate()}
                      >
                        {rejectMutation.isPending ? (
                          <LoaderCircle size={16} className={styles.spinner} />
                        ) : (
                          <FileX2 size={16} />
                        )}
                        Refuser le devis
                      </button>
                    </div>
                  </section>
                )}
              </>
            )}

            <button
              type="button"
              className={styles.downloadButton}
              onClick={() => {
                if (isCommercialPreview) {
                  void downloadQuoteDocument({
                    id: quote.id,
                    fileName: quote.fileName,
                  });
                  return;
                }
                void downloadPublicQuoteDocument(token as string);
              }}
            >
              <Download size={16} />
              Télécharger en PDF
            </button>

            {quote.consultation.acceptedAt && (
              <div className={styles.resultPanel} data-state="accepted">
                <CheckCircle2 size={17} />
                <span>
                  Accepté le <strong>{formatDate(quote.consultation.acceptedAt)}</strong>
                </span>
              </div>
            )}

            {quote.consultation.rejectedAt && (
              <div className={styles.resultPanel} data-state="rejected">
                <FileX2 size={17} />
                <span>
                  Refusé le <strong>{formatDate(quote.consultation.rejectedAt)}</strong>
                  {quote.consultation.rejectionReason && (
                    <small>{quote.consultation.rejectionReason}</small>
                  )}
                </span>
              </div>
            )}
          </aside>
        </section>
      </div>
    </main>
  );
}
