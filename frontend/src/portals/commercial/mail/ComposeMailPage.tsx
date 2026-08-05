import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  LoaderCircle,
  Mail,
  Paperclip,
  Send,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { type ChangeEvent, type FormEvent, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  getMailApiErrorMessage,
  type MailAccount,
} from "@/features/mail-account/api/mailAccount.api";
import {
  useMailAccount,
  useSendMail,
} from "@/features/mail-account/api/mailAccount.queries";
import styles from "./ComposeMailPage.module.css";

type ConnectedMailAccount = Extract<MailAccount, { connected: true }>;

const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024;
const MAX_ATTACHMENTS_TOTAL_SIZE = 20 * 1024 * 1024;
const ALLOWED_ATTACHMENT_EXTENSIONS = [
  ".pdf",
  ".docx",
  ".xlsx",
  ".png",
  ".jpg",
  ".jpeg",
];
const ATTACHMENT_ACCEPT = ALLOWED_ATTACHMENT_EXTENSIONS.join(",");

function isConnectedAccount(
  account: MailAccount | undefined,
): account is ConnectedMailAccount {
  return account?.connected === true;
}

function isUuid(value: string | null): value is string {
  return Boolean(
    value &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    ),
  );
}

function formatFileSize(size: number): string {
  if (size === 0) {
    return "0 Ko";
  }

  if (size < 1024 * 1024) {
    return `${Math.max(1, Math.round(size / 1024))} Ko`;
  }

  return `${(size / (1024 * 1024)).toLocaleString("fr-FR", {
    maximumFractionDigits: 1,
  })} Mo`;
}

function getAttachmentSelectionError(files: File[]): string | null {
  if (files.length > MAX_ATTACHMENTS) {
    return `Vous pouvez joindre au maximum ${MAX_ATTACHMENTS} fichiers.`;
  }

  const oversizedFile = files.find((file) => file.size > MAX_ATTACHMENT_SIZE);
  if (oversizedFile) {
    return `Le fichier « ${oversizedFile.name} » dépasse la limite de 5 Mo.`;
  }

  const emptyFile = files.find((file) => file.size === 0);
  if (emptyFile) {
    return `Le fichier « ${emptyFile.name} » est vide.`;
  }

  const unsupportedFile = files.find((file) => {
    const lowercaseName = file.name.toLowerCase();
    return !ALLOWED_ATTACHMENT_EXTENSIONS.some((extension) =>
      lowercaseName.endsWith(extension),
    );
  });
  if (unsupportedFile) {
    return `Le format du fichier « ${unsupportedFile.name} » n’est pas autorisé.`;
  }

  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  if (totalSize > MAX_ATTACHMENTS_TOTAL_SIZE) {
    return "La taille totale des pièces jointes ne doit pas dépasser 20 Mo.";
  }

  return null;
}

function getFileIdentity(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

export default function ComposeMailPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const accountQuery = useMailAccount();
  const sendMail = useSendMail();
  const [recipient, setRecipient] = useState(searchParams.get("to") ?? "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const recipientName = searchParams.get("name");
  const leadId = searchParams.get("leadId");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSentTo(null);

    try {
      await sendMail.mutateAsync({
        to: recipient.trim(),
        subject: subject.trim(),
        body: body.trim(),
        qualifiedLeadId: isUuid(leadId) ? leadId : undefined,
        attachments,
      });
      setSentTo(recipient.trim());
      setSubject("");
      setBody("");
      setAttachments([]);
      setAttachmentError(null);
    } catch {
      // L'erreur de mutation est rendue sous le formulaire.
    }
  };

  const selectAttachments = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";

    const existingIdentities = new Set(attachments.map(getFileIdentity));
    const newFiles = selectedFiles.filter(
      (file) => !existingIdentities.has(getFileIdentity(file)),
    );
    const nextAttachments = [...attachments, ...newFiles];
    const selectionError = getAttachmentSelectionError(nextAttachments);

    if (selectionError) {
      setAttachmentError(selectionError);
      return;
    }

    setAttachments(nextAttachments);
    setAttachmentError(null);
  };

  const removeAttachment = (fileToRemove: File) => {
    setAttachments((currentAttachments) =>
      currentAttachments.filter((file) => file !== fileToRemove),
    );
    setAttachmentError(null);
  };

  const connectedAccount = isConnectedAccount(accountQuery.data)
    ? accountQuery.data
    : null;
  const isFormValid =
    recipient.trim().length > 0 &&
    subject.trim().length > 0 &&
    body.trim().length > 0;

  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <button
          className={styles.backButton}
          type="button"
          aria-label="Revenir à la page précédente"
          title="Retour"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft size={18} aria-hidden="true" />
        </button>
        <div>
          <span className={styles.eyebrow}>Messagerie</span>
          <h1>Nouveau message</h1>
          <p>
            {recipientName
              ? `Écrire à ${recipientName}`
              : "Rédiger un e-mail commercial"}
          </p>
        </div>
      </header>

      {sentTo && (
        <div className={styles.successBanner} role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>Message envoyé à {sentTo}.</span>
        </div>
      )}

      {accountQuery.isLoading && (
        <div className={styles.loadingState} aria-live="polite">
          <LoaderCircle
            className={styles.spinner}
            size={22}
            aria-hidden="true"
          />
          Vérification du compte e-mail…
        </div>
      )}

      {accountQuery.isError && (
        <div className={styles.errorState} role="alert">
          <AlertCircle size={22} aria-hidden="true" />
          <div>
            <strong>Le compte e-mail est indisponible</strong>
            <span>
              {getMailApiErrorMessage(
                accountQuery.error,
                "Impossible de vérifier le compte connecté.",
              )}
            </span>
          </div>
        </div>
      )}

      {accountQuery.data && !accountQuery.data.connected && (
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon}>
            <Mail size={25} aria-hidden="true" />
          </span>
          <h2>
            {accountQuery.data.status === "reconnect_required"
              ? "Reconnexion Gmail requise"
              : "Connectez votre compte Gmail"}
          </h2>
          <p>
            {accountQuery.data.status === "reconnect_required"
              ? "Google demande une nouvelle autorisation avant le prochain envoi."
              : "Un compte connecté est requis avant le premier envoi."}
          </p>
          <Link to="/commercial/settings/mail">
            <Settings size={16} aria-hidden="true" />
            {accountQuery.data.status === "reconnect_required"
              ? "Reconnecter Google"
              : "Ouvrir les paramètres"}
          </Link>
        </div>
      )}

      {connectedAccount && (
        <div className={styles.composeLayout}>
          <form className={styles.composer} onSubmit={submit}>
            <div className={styles.fromRow}>
              <span>De</span>
              <strong>{connectedAccount.email}</strong>
              <span className={styles.connectedMark}>
                <CheckCircle2 size={13} aria-hidden="true" />
                Gmail
              </span>
            </div>

            <label className={styles.field}>
              <span>À</span>
              <input
                type="email"
                autoComplete="email"
                value={recipient}
                maxLength={320}
                required
                placeholder="contact@entreprise.fr"
                onChange={(event) => setRecipient(event.target.value)}
              />
            </label>

            <label className={styles.field}>
              <span>Objet</span>
              <input
                type="text"
                value={subject}
                maxLength={200}
                required
                placeholder="Objet du message"
                onChange={(event) => setSubject(event.target.value)}
              />
            </label>

            <label className={styles.messageField}>
              <span>Message</span>
              <textarea
                value={body}
                maxLength={50_000}
                required
                placeholder="Rédigez votre message…"
                onChange={(event) => setBody(event.target.value)}
              />
            </label>

            <section
              className={styles.attachmentsSection}
              aria-labelledby="mail-attachments-title"
            >
              <div className={styles.attachmentsHeader}>
                <div>
                  <strong id="mail-attachments-title">Pièces jointes</strong>
                  <span>PDF, Word, Excel, PNG ou JPEG · 5 Mo par fichier</span>
                </div>
                <label className={styles.attachmentButton}>
                  <Paperclip size={15} aria-hidden="true" />
                  Ajouter
                  <input
                    className={styles.fileInput}
                    type="file"
                    accept={ATTACHMENT_ACCEPT}
                    multiple
                    disabled={sendMail.isPending}
                    onChange={selectAttachments}
                  />
                </label>
              </div>

              {attachments.length > 0 && (
                <ul className={styles.attachmentList}>
                  {attachments.map((file) => (
                    <li key={getFileIdentity(file)}>
                      <span className={styles.attachmentIcon}>
                        <FileText size={16} aria-hidden="true" />
                      </span>
                      <span className={styles.attachmentIdentity}>
                        <strong>{file.name}</strong>
                        <small>{formatFileSize(file.size)}</small>
                      </span>
                      <button
                        type="button"
                        disabled={sendMail.isPending}
                        aria-label={`Retirer ${file.name}`}
                        title="Retirer la pièce jointe"
                        onClick={() => removeAttachment(file)}
                      >
                        <X size={15} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <span className={styles.attachmentSummary}>
                {attachments.length} / {MAX_ATTACHMENTS} fichier
                {attachments.length > 1 ? "s" : ""} ·{" "}
                {formatFileSize(
                  attachments.reduce((sum, file) => sum + file.size, 0),
                )}{" "}
                / 20 Mo
              </span>
            </section>

            {attachmentError && (
              <div className={styles.formError} role="alert">
                <AlertCircle size={17} aria-hidden="true" />
                <span>{attachmentError}</span>
              </div>
            )}

            {sendMail.error && (
              <div className={styles.formError} role="alert">
                <AlertCircle size={17} aria-hidden="true" />
                <span>
                  {getMailApiErrorMessage(
                    sendMail.error,
                    "Le message n’a pas pu être envoyé.",
                  )}
                </span>
              </div>
            )}

            <footer className={styles.composerFooter}>
              <span>
                {body.length.toLocaleString("fr-FR")} / 50 000 caractères
              </span>
              <button
                type="submit"
                disabled={!isFormValid || sendMail.isPending}
              >
                {sendMail.isPending ? (
                  <LoaderCircle
                    className={styles.spinner}
                    size={17}
                    aria-hidden="true"
                  />
                ) : (
                  <Send size={17} aria-hidden="true" />
                )}
                {sendMail.isPending ? "Envoi…" : "Envoyer"}
              </button>
            </footer>
          </form>

          <aside className={styles.accountAside}>
            <span className={styles.accountIcon}>
              <ShieldCheck size={20} aria-hidden="true" />
            </span>
            <h2>Adresse d’envoi</h2>
            <strong>{connectedAccount.email}</strong>
            <Link to="/commercial/settings/mail">
              <Settings size={14} aria-hidden="true" />
              Gérer le compte
            </Link>
          </aside>
        </div>
      )}
    </section>
  );
}
