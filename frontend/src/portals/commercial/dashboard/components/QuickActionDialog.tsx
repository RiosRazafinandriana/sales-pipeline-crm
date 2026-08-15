import {
  BriefcaseBusiness,
  CalendarDays,
  Check,
  CircleAlert,
  Clock3,
  Copy,
  ExternalLink,
  FileText,
  Mail,
  MessageSquareText,
  Paperclip,
  Phone,
  Search,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useProject } from "@/app/providers/useProject";
import {
  formatMailAttachmentSize,
  getMailAttachmentIdentity,
  getMailAttachmentSelectionError,
  MAIL_ATTACHMENT_ACCEPT,
  MAX_MAIL_ATTACHMENTS,
} from "@/features/mail-account/lib/mailAttachments";
import { useMailTemplate } from "@/features/mail-templates/api/mailTemplate.queries";
import { useMailAccount } from "@/features/mail-account/api/mailAccount.queries";
import type { CreateAppointmentInput } from "@/features/appointments/model/appointment.types";
import type {
  QuotePaymentMethod,
  RecordQuotePaymentInput,
} from "@/features/quotes/model/quote.types";
import {
  getUsedMailTemplateVariables,
  renderMailTemplate,
} from "@/features/mail-templates/lib/mailTemplateRenderer";
import type { MailTemplateKind } from "@/features/mail-templates/model/mailTemplate.types";
import { resolvePublicQuoteShareUrl } from "@/features/quotes/lib/publicQuoteUrl";
import type { CallOutcome } from "../commercialDashboard.api";
import {
  canApplyCommercialKanbanTransition,
  isValidKanbanEntityId,
  type CommercialTransitionPayload,
  type TransitionCommunicationStatus,
} from "../commercialKanbanTransitions";
import {
  getCommercialDialogBehavior,
  getCommercialDialogCopy,
} from "../commercialActionUi";
import type {
  AppointmentType,
  CommercialAction,
  CommercialLead,
  LeadStatus,
} from "../commercialDashboard.types";
import styles from "../CommercialActionsPage.module.css";

export interface QuickActionResult {
  status?: LeadStatus;
  appointmentAt?: string;
  reminderAt?: string;
  appointmentType?: AppointmentType;
  appointment?: CreateAppointmentInput;
  phone?: string;
  toast: string;
  mockOnly?: boolean;
  transitionPayload?: CommercialTransitionPayload;
  openQuoteAfter?: boolean;
  call?: {
    outcome: CallOutcome;
    content: string;
    recontactDate?: string;
  };
  email?: {
    usage: "quotes" | "follow_ups";
    to: string;
    subject: string;
    body: string;
    htmlBody?: string;
    attachments: File[];
  };
  payment?: RecordQuotePaymentInput;
}

type QuickActionDialogProps = {
  lead: CommercialLead;
  action: CommercialAction;
  isPending?: boolean;
  error?: string | null;
  onClose: () => void;
  onComplete: (result: QuickActionResult) => void | Promise<void>;
};

const NEXT_STEPS: Array<{ value: LeadStatus; label: string }> = [
  { value: "en_qualification", label: "Continuer la qualification" },
  { value: "devis_a_envoyer", label: "Créer un devis" },
  { value: "a_recontacter", label: "Planifier un rappel" },
  { value: "acquis", label: "Le client accepte" },
  { value: "perdu", label: "Classer comme perdu" },
];

const QUOTE_RESPONSE_STEPS = NEXT_STEPS.filter((step) =>
  ["acquis", "devis_a_envoyer", "perdu"].includes(step.value),
);

function toLocalInputValue(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function defaultReminder(): string {
  const value = new Date();
  value.setDate(value.getDate() + 1);
  value.setHours(9, 0, 0, 0);
  return toLocalInputValue(value);
}

function todayInputValue(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(value);
}

const AUTOMATIC_VARIABLE_SOURCES: Record<string, string> = {
  lead_name: "Fiche du lead",
  client_name: "Fiche du client",
  company_name: "Fiche du client",
  client_email: "Fiche du client",
  client_phone: "Fiche du client",
  quote_number: "Devis sélectionné",
  public_url: "Lien sécurisé",
  quote_url: "Lien sécurisé",
  quote_total: "Montant du devis",
  quote_remaining: "Solde restant",
  issuer_name: "Projet actif",
  issuer_email: "Compte d’envoi",
  sender_name: "Compte d’envoi",
};

const MAIL_VARIABLE_LABELS: Record<string, string> = {
  client_name: "Nom du client",
  lead_name: "Nom du lead",
  company_name: "Nom de l’entreprise",
  client_email: "E-mail du client",
  client_phone: "Téléphone du client",
  quote_number: "Numéro du devis",
  public_url: "Lien du devis en ligne",
  quote_url: "Lien du devis en ligne",
  quote_total: "Montant total du devis",
  quote_remaining: "Solde restant à régler",
  issuer_name: "Nom de l’expéditeur",
  issuer_email: "E-mail de l’expéditeur",
  sender_name: "Nom de l’expéditeur",
};

function getMailVariableLabel(variable: { key: string; label: string }): string {
  const label = variable.label.trim();
  if (label && label !== variable.key) return label;
  return MAIL_VARIABLE_LABELS[variable.key] ?? variable.key.replaceAll("_", " ");
}

export function QuickActionDialog({
  lead,
  action,
  isPending,
  error,
  onClose,
  onComplete,
}: QuickActionDialogProps) {
  const copy = getCommercialDialogCopy(action);
  const dialogBehavior = getCommercialDialogBehavior(action);
  const isEmailDialog = dialogBehavior.isEmailDialog;
  const isHistoryDialog = dialogBehavior.isHistoryDialog;
  const templateKind: MailTemplateKind =
    action.primaryKind === "validate-follow-up" ? "followup" : "quote";
  const { currentProject } = useProject();
  const templateQuery = useMailTemplate(
    isEmailDialog ? currentProject?.id : undefined,
    templateKind,
  );
  const mailAccountQuery = useMailAccount(currentProject?.id);
  const publicQuoteShareUrl = resolvePublicQuoteShareUrl(lead.quote?.publicUrl);
  const consultationLine = publicQuoteShareUrl
    ? `\n\nVous pouvez consulter et signer le devis en ligne :\n${publicQuoteShareUrl}`
    : "";
  // Sans ce lien, le destinataire ne peut pas signer : le devis repartirait
  // vers une signature hors de l'outil, ce que le tunnel vise précisément à
  // supprimer. On bloque l'envoi plutôt que de laisser la ligne disparaître
  // silencieusement du message.
  const isQuoteEmail =
    action.primaryKind === "send-quote" ||
    action.primaryKind === "validate-follow-up";
  const missingShareLink = isQuoteEmail && !publicQuoteShareUrl;
  const [callOutcome, setCallOutcome] = useState<
    CallOutcome | "messagerie"
  >("a_repondu");
  const [nextStatus, setNextStatus] = useState<LeadStatus>(
    action.primaryKind === "process-response"
      ? "acquis"
      : lead.leadStatus === "a_recontacter"
        ? "a_recontacter"
        : "en_qualification",
  );
  const [reminderAt, setReminderAt] = useState(defaultReminder);
  const [notes, setNotes] = useState("");
  const quoteTotal = lead.quote?.amountTtc ?? 0;
  const quotePaid = lead.quote?.paidAmount ?? 0;
  const remainingAmount = Math.max(0, quoteTotal - quotePaid);
  const [paymentAmount, setPaymentAmount] = useState(
    remainingAmount > 0 ? String(remainingAmount) : "",
  );
  const [paymentDate, setPaymentDate] = useState(todayInputValue);
  const [paymentMethod, setPaymentMethod] =
    useState<QuotePaymentMethod>("bank_transfer");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentRequestId] = useState(() => crypto.randomUUID());
  const [lossCommunication, setLossCommunication] =
    useState<TransitionCommunicationStatus>("a_repondu");
  const [phone, setPhone] = useState(lead.phone);
  const [recipient, setRecipient] = useState(lead.email);
  const [subject, setSubject] = useState(
    action.primaryKind === "validate-follow-up"
      ? `Suite à notre proposition ${lead.quote?.number ?? ""}`.trim()
      : `Votre proposition commerciale ${lead.quote?.number ?? ""}`.trim(),
  );
  const [templateSubjectOverride, setTemplateSubjectOverride] = useState<
    string | null
  >(null);
  const [message, setMessage] = useState(
    action.primaryKind === "validate-follow-up"
      ? `Bonjour ${lead.company},\n\nAvez-vous eu le temps de consulter notre proposition ? Je reste disponible pour répondre à vos questions.${consultationLine}\n\nBien cordialement,`
      : `Bonjour ${lead.company},\n\nVotre proposition commerciale est disponible via le lien sécurisé ci-dessous. Je reste à votre disposition pour en échanger.${consultationLine}\n\nBien cordialement,`,
  );
  const [attachments, setAttachments] = useState<File[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [useTemplate, setUseTemplate] = useState(true);
  const [templateValues, setTemplateValues] = useState<Record<string, string>>(
    {},
  );
  const [templateValidationError, setTemplateValidationError] = useState<
    string | null
  >(null);
  const [invalidTemplateKeys, setInvalidTemplateKeys] = useState<string[]>([]);
  const [previewOpen, setPreviewOpen] = useState(isEmailDialog);
  const [previewMode, setPreviewMode] = useState<"quote" | "email">(
    action.primaryKind === "send-quote" && lead.quote?.id ? "quote" : "email",
  );
  const [quoteLinkCopied, setQuoteLinkCopied] = useState(false);
  const [appointmentType, setAppointmentType] = useState<AppointmentType>(
    lead.customFields.appointment_type === "rdv_decouverte" ||
      lead.customFields.type_rdv === "rdv_decouverte"
      ? "rdv_decouverte"
      : lead.customFields.appointment_type === "rdv_closing" ||
          lead.customFields.type_rdv === "rdv_closing"
        ? "rdv_closing"
        : "rdv",
  );
  const [appointmentDuration, setAppointmentDuration] = useState(60);
  const [appointmentLocation, setAppointmentLocation] = useState("");
  const [syncToGoogle, setSyncToGoogle] = useState(false);
  const [createGoogleMeet, setCreateGoogleMeet] = useState(false);
  const callNextSteps = NEXT_STEPS.filter((step) => {
    if (step.value === lead.leadStatus) return true;
    return canApplyCommercialKanbanTransition(lead.leadStatus, step.value);
  });
  const quoteResponse = lead.interactions.find(
    (interaction) => interaction.type === "reponse_devis",
  );
  const mailTemplate = templateQuery.data;
  const templateActive = useTemplate && Boolean(mailTemplate);
  const templateVariables = useMemo(
    () => (mailTemplate ? getUsedMailTemplateVariables(mailTemplate) : []),
    [mailTemplate],
  );
  const automaticTemplateValues = useMemo<Record<string, string>>(() => {
    const senderEmail = mailAccountQuery.data && "email" in mailAccountQuery.data
      ? mailAccountQuery.data.email
      : "";
    const projectName = currentProject?.name?.trim() ?? "";
    const quoteTotal = lead.quote?.amountTtc ?? 0;
    const quotePaid = lead.quote?.paidAmount ?? 0;
    const values = {
      lead_name: lead.company,
      client_name: lead.company,
      company_name: lead.company,
      client_email: lead.email,
      client_phone: lead.phone,
      quote_number: lead.quote?.number ?? "",
      public_url: publicQuoteShareUrl ?? "",
      quote_url: publicQuoteShareUrl ?? "",
      quote_total: quoteTotal > 0 ? formatCurrency(quoteTotal) : "",
      quote_remaining:
        quoteTotal > quotePaid ? formatCurrency(quoteTotal - quotePaid) : "",
      issuer_name: projectName || senderEmail || "Équipe commerciale",
      issuer_email: senderEmail,
      sender_name: projectName || senderEmail || "Équipe commerciale",
    };
    return Object.fromEntries(
      Object.entries(values).filter(([, value]) => value.trim().length > 0),
    );
  }, [currentProject?.name, lead, mailAccountQuery.data, publicQuoteShareUrl]);
  const resolvedTemplateValues = useMemo(
    () => ({ ...automaticTemplateValues, ...templateValues }),
    [automaticTemplateValues, templateValues],
  );
  const renderedTemplate = useMemo(
    () =>
      mailTemplate
        ? renderMailTemplate(mailTemplate, resolvedTemplateValues)
        : undefined,
    [mailTemplate, resolvedTemplateValues],
  );

  useEffect(() => {
    if (!templateActive || templateVariables.length === 0) return;
    setTemplateValues((current) => {
      const next = { ...current };
      let changed = false;
      for (const variable of templateVariables) {
        if (
          next[variable.key] == null ||
          String(next[variable.key]).trim().length === 0
        ) {
          const automatic = automaticTemplateValues[variable.key] ?? variable.defaultValue ?? "";
          if (automatic.trim().length > 0) {
            next[variable.key] = automatic;
            changed = true;
          }
        }
      }
      return changed ? next : current;
    });
  }, [automaticTemplateValues, templateActive, templateVariables]);
  const effectiveSubject = templateActive
    ? (templateSubjectOverride ?? renderedTemplate?.subject ?? "")
    : subject;
  const filledVariableCount = templateVariables.filter((variable) => {
    const value = resolvedTemplateValues[variable.key]
      ?? variable.defaultValue
      ?? "";
    return value.trim().length > 0;
  }).length;
  const googleCalendarConnected = Boolean(
    mailAccountQuery.data &&
    "calendarConnected" in mailAccountQuery.data &&
    mailAccountQuery.data.calendarConnected,
  );
  const hasValidQuoteId = isValidKanbanEntityId(lead.quote?.id);

  const reminderIso = useMemo(() => {
    const value = new Date(reminderAt);
    return Number.isNaN(value.getTime()) ? undefined : value.toISOString();
  }, [reminderAt]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isPending) onClose();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isPending, onClose]);

  const applyReminderPreset = (hours: number) => {
    const value = new Date();
    value.setHours(value.getHours() + hours);
    setReminderAt(toLocalInputValue(value));
  };

  const selectAttachments = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";

    const existingIdentities = new Set(
      attachments.map(getMailAttachmentIdentity),
    );
    const newFiles = selectedFiles.filter(
      (file) => !existingIdentities.has(getMailAttachmentIdentity(file)),
    );
    const nextAttachments = [...attachments, ...newFiles];
    const selectionError = getMailAttachmentSelectionError(nextAttachments);

    if (selectionError) {
      setAttachmentError(selectionError);
      return;
    }

    setAttachments(nextAttachments);
    setAttachmentError(null);
  };

  const removeAttachment = (fileToRemove: File) => {
    setAttachments((current) =>
      current.filter((file) => file !== fileToRemove),
    );
    setAttachmentError(null);
  };

  const validateTemplateBeforeSend = (): boolean => {
    if (!templateActive || !renderedTemplate) return true;
    const missingKeys = Array.from(new Set([
      ...renderedTemplate.missingVariables.map((variable) => variable.key),
      ...renderedTemplate.unresolvedKeys,
    ]));
    if (missingKeys.length === 0) return true;

    const labels = missingKeys.map((key) => {
      const variable = templateVariables.find((item) => item.key === key);
      return variable ? getMailVariableLabel(variable) : MAIL_VARIABLE_LABELS[key] ?? key;
    });
    setInvalidTemplateKeys(missingKeys);
    setTemplateValidationError(
      `${labels.length > 1 ? "Champs obligatoires à renseigner" : "Champ obligatoire à renseigner"} : ${labels.join(", ")}.`,
    );
    window.setTimeout(() => {
      const firstKey = missingKeys[0];
      const field = document.querySelector<HTMLElement>(
        `[data-mail-variable="${firstKey}"] input, [data-mail-variable="${firstKey}"] textarea`,
      );
      field?.scrollIntoView({ behavior: "smooth", block: "center" });
      field?.focus({ preventScroll: true });
    }, 0);
    return false;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending || missingShareLink) return;

    if (isEmailDialog) {
      if (!recipient.trim()) {
        setTemplateValidationError("Renseignez l’adresse e-mail du destinataire.");
        return;
      }
      if (!effectiveSubject.trim()) {
        setTemplateValidationError("Renseignez l’objet de l’e-mail.");
        return;
      }
      if (!templateActive && !message.trim()) {
        setTemplateValidationError("Rédigez le message avant l’envoi.");
        return;
      }
    }

    switch (action.primaryKind) {
      case "take-lead":
        await onComplete({
          status: "en_qualification",
          toast: `${lead.company} est maintenant en qualification.`,
        });
        return;

      case "call": {
        const needsReminder =
          callOutcome === "nrp" || callOutcome === "messagerie";
        const asksReminderAfterReply =
          callOutcome === "a_repondu" && nextStatus === "a_recontacter";
        const content =
          notes.trim() ||
          (callOutcome === "nrp"
            ? "Tentative NRP à rappeler"
            : callOutcome === "messagerie"
              ? "Messagerie vocale"
              : callOutcome === "non_attribué"
                ? "Numéro non attribué"
                : "Compte rendu d’appel");

        const movesToLost =
          callOutcome === "non_attribué" ||
          (callOutcome === "a_repondu" && nextStatus === "perdu");
        const createsQuote =
          callOutcome === "a_repondu" &&
          nextStatus === "devis_a_envoyer" &&
          canApplyCommercialKanbanTransition(
            lead.leadStatus,
            "devis_a_envoyer",
          );
        const schedulesRecontact =
          (needsReminder || asksReminderAfterReply) &&
          canApplyCommercialKanbanTransition(lead.leadStatus, "a_recontacter");
        const schedulesReminder = needsReminder || asksReminderAfterReply;
        const targetStatus: LeadStatus | undefined = movesToLost
          ? canApplyCommercialKanbanTransition(lead.leadStatus, "perdu")
            ? "perdu"
            : undefined
          : createsQuote
            ? "devis_a_envoyer"
            : schedulesRecontact
              ? "a_recontacter"
              : callOutcome === "a_repondu" &&
                  nextStatus !== lead.leadStatus &&
                  canApplyCommercialKanbanTransition(
                    lead.leadStatus,
                    nextStatus,
                  )
                ? nextStatus
                : undefined;
        const transitionPayload: CommercialTransitionPayload | undefined =
          targetStatus
            ? {
                noteAppel: content,
                dureeAppel: 0,
                ...(targetStatus === "a_recontacter"
                  ? {
                      noteRappel: content,
                      recontactDate: reminderIso,
                    }
                  : {}),
                ...(targetStatus === "perdu" || targetStatus === "a_recontacter"
                  ? {
                      statutCommunication:
                        callOutcome === "non_attribué"
                          ? "non_attribué"
                          : callOutcome,
                    }
                  : {}),
              }
            : undefined;

        await onComplete({
          status: targetStatus,
          transitionPayload,
          openQuoteAfter: targetStatus === "devis_a_envoyer",
          reminderAt: schedulesReminder ? reminderIso : undefined,
          toast:
            targetStatus === "perdu"
              ? "Le résultat d’appel a été enregistré et le lead classé comme perdu."
              : createsQuote
                ? "Appel enregistré. Vous pouvez maintenant créer le devis."
                : asksReminderAfterReply
                  ? "Rappel planifié après réponse client."
                  : callOutcome === "a_repondu"
                    ? "Appel enregistré et prochaine étape appliquée."
                    : callOutcome === "messagerie"
                      ? "Messagerie enregistrée et rappel programmé."
                      : callOutcome === "nrp"
                        ? "NRP enregistré et rappel programmé."
                        : callOutcome === "non_attribué"
                          ? "Le numéro est signalé comme non attribué."
                          : "Appel enregistré.",
          call: {
            outcome: callOutcome,
            content,
            recontactDate: schedulesReminder ? reminderIso : undefined,
          },
        });
        return;
      }

      case "send-quote":
        if (!validateTemplateBeforeSend()) return;
        await onComplete({
          status: "devis_envoyé",
          transitionPayload: { quoteId: lead.quote?.id },
          toast: `Le devis ${lead.quote?.number ?? ""} a été envoyé.`.trim(),
          email: {
            usage: "quotes",
            to: recipient,
            subject: effectiveSubject,
            body: templateActive ? (renderedTemplate?.textBody ?? "") : message,
            htmlBody: templateActive ? renderedTemplate?.htmlBody : undefined,
            attachments,
          },
        });
        return;

      case "validate-follow-up":
        if (!validateTemplateBeforeSend()) return;
        await onComplete({
          toast:
            "La relance a été validée et envoyée. La carte reste à relancer.",
          email: {
            usage: "follow_ups",
            to: recipient,
            subject: effectiveSubject,
            body: templateActive ? (renderedTemplate?.textBody ?? "") : message,
            htmlBody: templateActive ? renderedTemplate?.htmlBody : undefined,
            attachments,
          },
        });
        return;

      case "process-response":
        await onComplete({
          status: nextStatus,
          transitionPayload: { quoteId: lead.quote?.id },
          openQuoteAfter: nextStatus === "devis_a_envoyer",
          toast:
            nextStatus === "acquis"
              ? "Le devis est accepté et le lead est maintenant acquis."
              : nextStatus === "devis_a_envoyer"
                ? "La réponse est traitée. Un nouveau devis peut être préparé."
                : "Le devis est refusé et le lead classé comme perdu.",
        });
        return;

      case "record-payment": {
        const amount = Number(paymentAmount);
        if (!Number.isFinite(amount) || amount <= 0 || !paymentDate) return;
        await onComplete({
          payment: {
            amount,
            paidAt: new Date(`${paymentDate}T12:00:00`).toISOString(),
            method: paymentMethod,
            reference: paymentReference.trim() || undefined,
            note: notes.trim() || undefined,
            requestId: paymentRequestId,
          },
          toast: "Le paiement reçu a été enregistré.",
        });
        return;
      }

      case "mark-lost":
        await onComplete({
          status: "perdu",
          transitionPayload: {
            quoteId: lead.quote?.id,
            ...(lead.leadStatus === "en_qualification" ||
            lead.leadStatus === "a_recontacter"
              ? {
                  noteAppel: notes.trim() || "Lead classé comme perdu",
                  dureeAppel: 0,
                  statutCommunication: lossCommunication,
                }
              : {}),
          },
          toast: `${lead.company} a été classé comme perdu.`,
        });
        return;

      case "fix-phone":
        await onComplete({
          phone: phone.trim(),
          toast: "Le numéro a été corrigé dans la vue.",
          mockOnly: true,
        });
        return;

      case "prepare-appointment":
        if (!reminderIso || !currentProject?.id) return;
        {
          const endAt = new Date(
            new Date(reminderIso).getTime() + appointmentDuration * 60_000,
          ).toISOString();
          const typeLabel =
            appointmentType === "rdv_decouverte"
              ? "RDV découverte"
              : appointmentType === "rdv_closing"
                ? "RDV closing"
                : "RDV commercial";
          await onComplete({
            appointmentAt: reminderIso,
            appointmentType,
            appointment: {
              projectId: currentProject.id,
              qualifiedLeadId: lead.id,
              appointmentType,
              title: `${typeLabel} · ${lead.company}`,
              description: notes.trim() || undefined,
              startAt: reminderIso,
              endAt,
              timezone:
                Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
              location: appointmentLocation.trim() || undefined,
              syncToGoogle,
              createGoogleMeet: syncToGoogle && createGoogleMeet,
            },
            toast: syncToGoogle
              ? "Le rendez-vous est enregistré. La synchronisation Google a été demandée."
              : "Le rendez-vous est enregistré dans Monetiq Flow.",
          });
        }
        return;

      case "prepare-reminder":
        await onComplete({
          status:
            lead.leadStatus === "en_qualification"
              ? "a_recontacter"
              : lead.leadStatus,
          reminderAt: reminderIso,
          toast:
            lead.leadStatus === "en_qualification"
              ? "Le rappel a été planifié et le lead a été déplacé."
              : "Le rappel a été programmé.",
          transitionPayload:
            lead.leadStatus === "en_qualification"
              ? {
                  noteAppel: notes.trim() || "Rappel planifié",
                  noteRappel: notes.trim() || "Rappel planifié",
                  dureeAppel: 0,
                  recontactDate: reminderIso,
                  statutCommunication: "a_repondu" as const,
                }
              : undefined,
        });
        return;

      default:
        onClose();
    }
  };

  return (
    <div className={styles.dialogLayer}>
      <button
        type="button"
        className={styles.dialogBackdrop}
        aria-label="Fermer la fenêtre"
        onClick={() => {
          if (!isPending) onClose();
        }}
      />
      <section
        className={styles.quickDialog}
        data-preview={previewOpen && isEmailDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-action-title"
      >
        <header className={styles.quickDialogHeader}>
          <div>
            <span>{copy.eyebrow}</span>
            <h2 id="quick-action-title">{copy.title}</h2>
            <p>{copy.description}</p>
          </div>
          <button
            type="button"
            aria-label="Fermer"
            onClick={onClose}
            disabled={isPending}
          >
            <X size={18} />
          </button>
        </header>

        <div className={styles.dialogLeadSummary}>
          <span className={styles.dialogAvatar}>
            {lead.company
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0])
              .join("")
              .toUpperCase()}
          </span>
          <div>
            <strong>{lead.company}</strong>
            <span>
              {lead.email} · {lead.phone || "Numéro manquant"}
            </span>
          </div>
          <span className={styles.dialogScore}>{lead.score}/100</span>
        </div>

        <form
          className={styles.quickDialogForm}
          onSubmit={submit}
          noValidate={isEmailDialog}
        >
          {action.primaryKind === "take-lead" && (
            <div className={styles.confirmationPanel}>
              <Sparkles size={19} />
              <div>
                <strong>La qualification peut commencer</strong>
                <span>
                  Le lead sera déplacé vers « Intéressés / En qualification ».
                </span>
              </div>
            </div>
          )}

          {action.primaryKind === "call" && (
            <>
              <fieldset className={styles.choiceFieldset}>
                <legend>Résultat de l’appel</legend>
                <div className={styles.choiceGrid}>
                  {[
                    ["a_repondu", "A répondu", Phone],
                    ["nrp", "NRP", Clock3],
                    ["messagerie", "Messagerie", MessageSquareText],
                    ["non_attribué", "Non attribué", CircleAlert],
                  ].map(([value, label, Icon]) => (
                    <label
                      key={String(value)}
                      className={styles.choiceCard}
                      data-selected={callOutcome === value}
                    >
                      <input
                        type="radio"
                        name="call-outcome"
                        value={String(value)}
                        checked={callOutcome === value}
                        onChange={() =>
                          setCallOutcome(value as CallOutcome | "messagerie")
                        }
                      />
                      <Icon size={17} />
                      <span>{String(label)}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {callOutcome === "a_repondu" && (
                <fieldset className={styles.choiceFieldset}>
                  <legend>Quelle est la prochaine étape ?</legend>
                  <div className={styles.nextStepGrid}>
                    {callNextSteps.map((step) => (
                      <label
                        key={step.value}
                        data-selected={nextStatus === step.value}
                      >
                        <input
                          type="radio"
                          name="next-status"
                          checked={nextStatus === step.value}
                          onChange={() => setNextStatus(step.value)}
                        />
                        <span>{step.label}</span>
                        {nextStatus === step.value && <Check size={14} />}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}

              {(callOutcome === "nrp" || callOutcome === "messagerie") && (
                <div className={styles.reminderPanel}>
                  <label>Quand souhaitez-vous rappeler ?</label>
                  <div className={styles.presetRow}>
                    <button
                      type="button"
                      onClick={() => applyReminderPreset(2)}
                    >
                      Dans 2 h
                    </button>
                    <button
                      type="button"
                      onClick={() => applyReminderPreset(4)}
                    >
                      Dans 4 h
                    </button>
                    <button
                      type="button"
                      onClick={() => applyReminderPreset(24)}
                    >
                      Demain
                    </button>
                    <button
                      type="button"
                      onClick={() => applyReminderPreset(48)}
                    >
                      Après-demain
                    </button>
                  </div>
                  <label className={styles.inputLabel}>
                    Date et heure personnalisées
                    <input
                      type="datetime-local"
                      value={reminderAt}
                      onChange={(event) => setReminderAt(event.target.value)}
                      required
                    />
                  </label>
                </div>
              )}

              {callOutcome === "a_repondu" &&
                nextStatus === "a_recontacter" && (
                  <div className={styles.reminderPanel}>
                    <label>Quand souhaitez-vous rappeler ?</label>
                    <div className={styles.presetRow}>
                      <button
                        type="button"
                        onClick={() => applyReminderPreset(2)}
                      >
                        Dans 2 h
                      </button>
                      <button
                        type="button"
                        onClick={() => applyReminderPreset(4)}
                      >
                        Dans 4 h
                      </button>
                      <button
                        type="button"
                        onClick={() => applyReminderPreset(24)}
                      >
                        Demain
                      </button>
                      <button
                        type="button"
                        onClick={() => applyReminderPreset(48)}
                      >
                        Après-demain
                      </button>
                    </div>
                    <label className={styles.inputLabel}>
                      Date et heure personnalisées
                      <input
                        type="datetime-local"
                        value={reminderAt}
                        onChange={(event) => setReminderAt(event.target.value)}
                        required
                      />
                    </label>
                  </div>
                )}

              <label className={styles.inputLabel}>
                Note d’appel
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Ajoutez le contexte utile pour la prochaine action…"
                  rows={3}
                />
              </label>
            </>
          )}

          {isEmailDialog && (
            <>
              <div
                className={styles.mailTemplateMode}
                data-active={templateActive}
              >
                <span className={styles.mailTemplateModeIcon}>
                  <Sparkles size={17} />
                </span>
                <div>
                  <strong>Modèle d’e-mail</strong>
                  <small>
                    {templateQuery.isLoading
                      ? "Recherche du modèle du projet…"
                      : mailTemplate
                        ? `${mailTemplate.name} · ${templateVariables.length} variable${templateVariables.length > 1 ? "s" : ""}`
                        : "Aucun modèle configuré, rédaction manuelle disponible"}
                  </small>
                </div>
                {mailTemplate && (
                  <label className={styles.mailTemplateToggle}>
                    <input
                      type="checkbox"
                      checked={useTemplate}
                      onChange={(event) => {
                        setUseTemplate(event.target.checked);
                        setTemplateSubjectOverride(null);
                        setTemplateValidationError(null);
                        setInvalidTemplateKeys([]);
                      }}
                    />
                    <span aria-hidden="true" />
                    Utiliser
                  </label>
                )}
              </div>

              <div className={styles.emailFields}>
                <label className={styles.inputLabel}>
                  Destinataire
                  <input
                    type="email"
                    value={recipient}
                    onChange={(event) => setRecipient(event.target.value)}
                    required
                  />
                </label>
                <label className={styles.inputLabel}>
                  Objet
                  <input
                    value={effectiveSubject}
                    onChange={(event) => {
                      if (templateActive) {
                        setTemplateSubjectOverride(event.target.value);
                      } else {
                        setSubject(event.target.value);
                      }
                      setTemplateValidationError(null);
                    }}
                    required
                  />
                </label>
                {!templateActive && (
                  <label className={styles.inputLabel}>
                    Message
                    <textarea
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      rows={7}
                      required
                    />
                  </label>
                )}
              </div>

              {previewOpen && (
                <section className={styles.sendPreview} aria-label="Contrôle visuel avant envoi">
                  <header>
                    <div>
                      <span>Contrôle avant envoi</span>
                      <strong>Aperçu actualisé automatiquement</strong>
                    </div>
                    <div className={styles.sendPreviewTabs} role="tablist" aria-label="Type d’aperçu">
                      {lead.quote?.id && (
                        <button
                          type="button"
                          role="tab"
                          aria-selected={previewMode === "quote"}
                          data-active={previewMode === "quote"}
                          onClick={() => setPreviewMode("quote")}
                        >
                          <FileText size={14} /> Devis
                        </button>
                      )}
                      <button
                        type="button"
                        role="tab"
                        aria-selected={previewMode === "email"}
                        data-active={previewMode === "email"}
                        onClick={() => setPreviewMode("email")}
                      >
                        <Mail size={14} /> E-mail
                      </button>
                    </div>
                  </header>

                  {previewMode === "quote" && lead.quote?.id ? (
                    <iframe
                      className={styles.quotePreviewFrame}
                      title={`Aperçu du devis ${lead.quote.number}`}
                      src={`/commercial/devis/${lead.quote.id}/preview`}
                    />
                  ) : (
                    <div className={styles.emailPreview}>
                      <span>Aperçu du message</span>
                      <strong>{effectiveSubject}</strong>
                      {templateActive ? (
                        <iframe
                          title="Aperçu de l’e-mail"
                          srcDoc={renderedTemplate?.htmlBody ?? ""}
                          sandbox=""
                        />
                      ) : (
                        <p>{message}</p>
                      )}
                    </div>
                  )}
                </section>
              )}

              {templateActive && (
                <section className={styles.mailVariablesPanel}>
                  <header>
                    <div>
                      <strong>Variables du message</strong>
                      <small>
                        Vérifiez les données préremplies ou adaptez-les pour cet envoi.
                      </small>
                    </div>
                    <span data-complete={filledVariableCount === templateVariables.length}>
                      <Check size={12} /> {filledVariableCount}/{templateVariables.length} remplies
                    </span>
                  </header>

                  {templateVariables.length === 0 ? (
                    <div className={styles.mailVariablesEmpty}>
                      <Check size={15} />
                      Ce modèle ne contient aucune variable à renseigner.
                    </div>
                  ) : (
                    <div className={styles.mailVariablesGrid}>
                      {templateVariables.map((variable) => {
                        const value =
                          resolvedTemplateValues[variable.key] ??
                          variable.defaultValue ??
                          "";
                        const wasCustomized = Object.prototype.hasOwnProperty.call(
                          templateValues,
                          variable.key,
                        );
                        const isAutomatic = !wasCustomized
                          && Object.prototype.hasOwnProperty.call(
                            automaticTemplateValues,
                            variable.key,
                          );
                        const source = isAutomatic
                          ? (AUTOMATIC_VARIABLE_SOURCES[variable.key] ?? "Donnée automatique")
                          : wasCustomized
                            ? "Modifiée pour cet envoi"
                            : variable.defaultValue
                              ? "Valeur du modèle"
                              : "À renseigner";
                        const updateValue = (nextValue: string) => {
                          setTemplateValues((current) => ({
                            ...current,
                            [variable.key]: nextValue,
                          }));
                          setInvalidTemplateKeys((current) =>
                            current.filter((key) => key !== variable.key),
                          );
                          setTemplateValidationError(null);
                        };

                        return (
                          <label
                            key={variable.key}
                            className={styles.mailVariableField}
                            data-mail-variable={variable.key}
                            data-invalid={invalidTemplateKeys.includes(variable.key)}
                          >
                            <span>
                              <strong>{getMailVariableLabel(variable)}</strong>
                              <code>{`{{${variable.key}}}`}</code>
                              <em data-ready={value.trim().length > 0}>
                                {value.trim().length > 0 ? <Check size={10} /> : null}
                                {value.trim().length > 0
                                  ? "Remplie"
                                  : variable.required
                                    ? "Obligatoire"
                                    : "Facultative"}
                              </em>
                            </span>
                            {variable.type === "textarea" ? (
                              <textarea
                                value={value}
                                onChange={(event) =>
                                  updateValue(event.target.value)
                                }
                                rows={3}
                                aria-required={variable.required}
                                aria-invalid={invalidTemplateKeys.includes(variable.key)}
                                placeholder={`Renseigner ${getMailVariableLabel(variable).toLowerCase()}`}
                              />
                            ) : (
                              <input
                                type={variable.type}
                                value={value}
                                onChange={(event) =>
                                  updateValue(event.target.value)
                                }
                                aria-required={variable.required}
                                aria-invalid={invalidTemplateKeys.includes(variable.key)}
                                placeholder={`Renseigner ${getMailVariableLabel(variable).toLowerCase()}`}
                              />
                            )}
                            <small className={styles.mailVariableSource} data-automatic={isAutomatic}>
                              {source}
                            </small>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {templateValidationError && (
                <div className={styles.dialogError} role="alert">
                  <CircleAlert size={16} />
                  {templateValidationError}
                </div>
              )}

              {isQuoteEmail && (
                <section className={styles.quoteSharePanel}>
                  <header>
                    <span><ExternalLink size={15} /></span>
                    <div>
                      <strong>Lien du devis en ligne</strong>
                      <small>Ce lien sécurisé est automatiquement inclus dans le message.</small>
                    </div>
                  </header>
                  {publicQuoteShareUrl ? (
                    <div className={styles.quoteShareRow}>
                      <input
                        aria-label="Lien public du devis"
                        readOnly
                        value={publicQuoteShareUrl}
                        onFocus={(event) => event.target.select()}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(publicQuoteShareUrl).then(() => {
                            setQuoteLinkCopied(true);
                            window.setTimeout(() => setQuoteLinkCopied(false), 1800);
                          });
                        }}
                      >
                        {quoteLinkCopied ? <Check size={14} /> : <Copy size={14} />}
                        {quoteLinkCopied ? "Copié" : "Copier"}
                      </button>
                      {lead.quote?.id && (
                        <a
                          href={`/commercial/devis/${lead.quote.id}/preview`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <ExternalLink size={14} /> Prévisualiser
                        </a>
                      )}
                    </div>
                  ) : (
                    <p>Le lien sécurisé est en cours de préparation.</p>
                  )}
                </section>
              )}

              <section className={styles.mailAttachmentsPanel}>
                <header>
                  <div>
                    <strong>Pièces jointes</strong>
                    <small>
                      Facultatif · aucun devis n’est joint automatiquement
                    </small>
                  </div>
                  <label>
                    <Paperclip size={14} />
                    Ajouter
                    <input
                      type="file"
                      accept={MAIL_ATTACHMENT_ACCEPT}
                      multiple
                      disabled={isPending}
                      onChange={selectAttachments}
                    />
                  </label>
                </header>

                {attachments.length > 0 ? (
                  <ul>
                    {attachments.map((file) => (
                      <li key={getMailAttachmentIdentity(file)}>
                        <span>
                          <FileText size={15} />
                        </span>
                        <div>
                          <strong>{file.name}</strong>
                          <small>{formatMailAttachmentSize(file.size)}</small>
                        </div>
                        <button
                          type="button"
                          disabled={isPending}
                          aria-label={`Retirer ${file.name}`}
                          onClick={() => removeAttachment(file)}
                        >
                          <X size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    Le client consultera le devis depuis le lien sécurisé du
                    message. Ajoutez ici uniquement les documents nécessaires.
                  </p>
                )}

                <footer>
                  {attachments.length} / {MAX_MAIL_ATTACHMENTS} fichier
                  {attachments.length > 1 ? "s" : ""} ·{" "}
                  {formatMailAttachmentSize(
                    attachments.reduce((sum, file) => sum + file.size, 0),
                  )}{" "}
                  / 20 Mo
                </footer>
              </section>

              {attachmentError && (
                <div className={styles.dialogError} role="alert">
                  <CircleAlert size={16} />
                  {attachmentError}
                </div>
              )}

            </>
          )}

          {action.primaryKind === "process-response" && (
            <>
              <div className={styles.clientMessage}>
                <span>
                  <Mail size={15} /> Réponse enregistrée sur le devis
                </span>
                <p>
                  {quoteResponse?.content?.trim() ||
                    "La réponse du client est enregistrée. Choisissez maintenant la suite commerciale."}
                </p>
              </div>
              <fieldset className={styles.choiceFieldset}>
                <legend>Prochaine étape</legend>
                <div className={styles.nextStepGrid}>
                  {QUOTE_RESPONSE_STEPS.map((step) => (
                    <label
                      key={step.value}
                      data-selected={nextStatus === step.value}
                    >
                      <input
                        type="radio"
                        name="response-next-status"
                        checked={nextStatus === step.value}
                        onChange={() => setNextStatus(step.value)}
                      />
                      <span>{step.label}</span>
                      {nextStatus === step.value && <Check size={14} />}
                    </label>
                  ))}
                </div>
              </fieldset>
            </>
          )}

          {action.primaryKind === "mark-lost" && (
            <>
              {["a_repondu", "a_relancer"].includes(lead.leadStatus) ? (
                <div className={styles.clientMessage}>
                  <span>
                    <FileText size={15} /> Refus du devis
                  </span>
                  <p>
                    Le devis {lead.quote?.number ?? "actif"} sera marqué comme
                    refusé et la carte sera déplacée vers Perdu.
                  </p>
                </div>
              ) : (
                <fieldset className={styles.choiceFieldset}>
                  <legend>Contexte de la perte</legend>
                  <div className={styles.nextStepGrid}>
                    {[
                      ["a_repondu", "Décision après échange"],
                      ["non_attribué", "Numéro non attribué"],
                    ].map(([value, label]) => (
                      <label
                        key={value}
                        data-selected={lossCommunication === value}
                      >
                        <input
                          type="radio"
                          name="loss-communication"
                          checked={lossCommunication === value}
                          onChange={() =>
                            setLossCommunication(
                              value as TransitionCommunicationStatus,
                            )
                          }
                        />
                        <span>{label}</span>
                        {lossCommunication === value && <Check size={14} />}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              {!["a_repondu", "a_relancer"].includes(lead.leadStatus) && (
                <label className={styles.inputLabel}>
                  Motif ou note interne
                  <textarea
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Précisez pourquoi cette opportunité est clôturée…"
                    rows={4}
                  />
                </label>
              )}
              {lead.leadStatus === "a_relancer" && !hasValidQuoteId && (
                <div className={styles.dialogError} role="alert">
                  <CircleAlert size={16} />
                  Cette carte ne possède aucun devis actif. La transition ne
                  peut pas refuser le devis associé. Vérifiez les données de ce
                  lead avant de le classer comme perdu.
                </div>
              )}
            </>
          )}

          {action.primaryKind === "fix-phone" && (
            <label className={styles.inputLabel}>
              Nouveau numéro
              <input
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+33 6 00 00 00 00"
                required
              />
            </label>
          )}

          {action.primaryKind === "prepare-appointment" && (
            <>
              <fieldset className={styles.choiceFieldset}>
                <legend>Type de rendez-vous</legend>
                <div className={styles.appointmentTypeGrid}>
                  {[
                    {
                      value: "rdv_decouverte" as const,
                      label: "RDV découverte",
                      description: "Comprendre le besoin",
                      icon: Search,
                    },
                    {
                      value: "rdv" as const,
                      label: "RDV commercial",
                      description: "Avancer sur le projet",
                      icon: CalendarDays,
                    },
                    {
                      value: "rdv_closing" as const,
                      label: "RDV closing",
                      description: "Décision ou signature",
                      icon: BriefcaseBusiness,
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <label
                        key={item.value}
                        data-selected={appointmentType === item.value}
                      >
                        <input
                          type="radio"
                          name="appointment-type"
                          checked={appointmentType === item.value}
                          onChange={() => setAppointmentType(item.value)}
                        />
                        <Icon size={17} />
                        <span>
                          <strong>{item.label}</strong>
                          <small>{item.description}</small>
                        </span>
                        {appointmentType === item.value && <Check size={14} />}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <label className={styles.inputLabel}>
                Date et heure du rendez-vous
                <input
                  type="datetime-local"
                  value={reminderAt}
                  onChange={(event) => setReminderAt(event.target.value)}
                  required
                />
              </label>
              <div className={styles.appointmentDetailsGrid}>
                <label className={styles.inputLabel}>
                  Durée
                  <select
                    value={appointmentDuration}
                    onChange={(event) =>
                      setAppointmentDuration(Number(event.target.value))
                    }
                  >
                    <option value={30}>30 minutes</option>
                    <option value={45}>45 minutes</option>
                    <option value={60}>1 heure</option>
                    <option value={90}>1 h 30</option>
                    <option value={120}>2 heures</option>
                  </select>
                </label>
                <label className={styles.inputLabel}>
                  Lieu ou canal
                  <input
                    value={appointmentLocation}
                    onChange={(event) =>
                      setAppointmentLocation(event.target.value)
                    }
                    placeholder="Bureau, téléphone, visioconférence…"
                  />
                </label>
              </div>
              <label className={styles.inputLabel}>
                Objectif et points à préparer
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={4}
                  placeholder="Décideurs présents, objections à lever, proposition à présenter…"
                />
              </label>
              <div className={styles.calendarSyncPanel}>
                <label>
                  <input
                    type="checkbox"
                    checked={syncToGoogle}
                    disabled={!googleCalendarConnected}
                    onChange={(event) => {
                      setSyncToGoogle(event.target.checked);
                      if (!event.target.checked) setCreateGoogleMeet(false);
                    }}
                  />
                  <span>
                    <strong>Synchroniser avec Google Calendar</strong>
                    <small>
                      {googleCalendarConnected
                        ? "Invitation et rappels Google pour ce rendez-vous."
                        : "Reconnectez Google dans les paramètres pour autoriser Calendar."}
                    </small>
                  </span>
                </label>
                {syncToGoogle && (
                  <label>
                    <input
                      type="checkbox"
                      checked={createGoogleMeet}
                      onChange={(event) =>
                        setCreateGoogleMeet(event.target.checked)
                      }
                    />
                    <span>
                      <strong>Créer un lien Google Meet</strong>
                      <small>
                        Le lien sera ajouté au rendez-vous et à l’invitation.
                      </small>
                    </span>
                  </label>
                )}
              </div>
            </>
          )}

          {action.primaryKind === "prepare-reminder" && (
            <>
              <div className={styles.reminderPanel}>
                <label>Quand souhaitez-vous rappeler ?</label>
                <div className={styles.presetRow}>
                  <button type="button" onClick={() => applyReminderPreset(2)}>
                    Dans 2 h
                  </button>
                  <button type="button" onClick={() => applyReminderPreset(4)}>
                    Dans 4 h
                  </button>
                  <button type="button" onClick={() => applyReminderPreset(24)}>
                    Demain
                  </button>
                  <button type="button" onClick={() => applyReminderPreset(48)}>
                    Après-demain
                  </button>
                </div>
                <label className={styles.inputLabel}>
                  Date et heure du rappel
                  <input
                    type="datetime-local"
                    value={reminderAt}
                    onChange={(event) => setReminderAt(event.target.value)}
                    required
                  />
                </label>
              </div>
              <label className={styles.inputLabel}>
                Note de rappel
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Motif du rappel, contexte, prochaine action…"
                  rows={3}
                />
              </label>
            </>
          )}

          {action.primaryKind === "record-payment" && (
            <div className={styles.paymentPanel}>
              <div className={styles.paymentSummary}>
                <span>
                  Total du devis
                  <strong>
                    {new Intl.NumberFormat("fr-FR", {
                      style: "currency",
                      currency: lead.quote?.currency ?? "EUR",
                    }).format(quoteTotal)}
                  </strong>
                </span>
                <span>
                  Déjà enregistré
                  <strong>
                    {new Intl.NumberFormat("fr-FR", {
                      style: "currency",
                      currency: lead.quote?.currency ?? "EUR",
                    }).format(quotePaid)}
                  </strong>
                </span>
                <span data-emphasis="true">
                  Reste à payer
                  <strong>
                    {new Intl.NumberFormat("fr-FR", {
                      style: "currency",
                      currency: lead.quote?.currency ?? "EUR",
                    }).format(remainingAmount)}
                  </strong>
                </span>
              </div>
              <div className={styles.paymentFields}>
                <label className={styles.inputLabel}>
                  Montant reçu
                  <input
                    type="number"
                    min="0.01"
                    max={remainingAmount || undefined}
                    step="0.01"
                    value={paymentAmount}
                    onChange={(event) => setPaymentAmount(event.target.value)}
                    required
                  />
                </label>
                <label className={styles.inputLabel}>
                  Date de réception
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={(event) => setPaymentDate(event.target.value)}
                    required
                  />
                </label>
                <label className={styles.inputLabel}>
                  Mode de paiement
                  <select
                    value={paymentMethod}
                    onChange={(event) =>
                      setPaymentMethod(event.target.value as QuotePaymentMethod)
                    }
                  >
                    <option value="bank_transfer">Virement bancaire</option>
                    <option value="card">Carte bancaire</option>
                    <option value="cash">Espèces</option>
                    <option value="check">Chèque</option>
                    <option value="other">Autre</option>
                  </select>
                </label>
                <label className={styles.inputLabel}>
                  Référence (facultatif)
                  <input
                    value={paymentReference}
                    onChange={(event) => setPaymentReference(event.target.value)}
                    placeholder="N° de virement, reçu…"
                    maxLength={120}
                  />
                </label>
              </div>
              <label className={styles.inputLabel}>
                Note interne (facultatif)
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Acompte, solde, précision comptable…"
                  rows={3}
                  maxLength={1000}
                />
              </label>
              <p className={styles.paymentNotice}>
                Cette action enregistre un encaissement déjà reçu. Elle n’envoie
                ni demande ni lien de paiement au client.
              </p>
            </div>
          )}

          {isHistoryDialog && (
            <div className={styles.timeline}>
              <div>
                <span className={styles.timelineIcon}>
                  <Mail size={14} />
                </span>
                <div>
                  <strong>Devis envoyé</strong>
                  <p>
                    {lead.quote?.number ?? "Proposition commerciale"} transmis
                    au prospect
                  </p>
                </div>
                <time>Il y a 2 j</time>
              </div>
              <div>
                <span className={styles.timelineIcon}>
                  <Phone size={14} />
                </span>
                <div>
                  <strong>Échange téléphonique</strong>
                  <p>Qualification et validation du besoin</p>
                </div>
                <time>Il y a 4 j</time>
              </div>
              <div>
                <span className={styles.timelineIcon}>
                  <Sparkles size={14} />
                </span>
                <div>
                  <strong>Lead créé</strong>
                  <p>Source : {lead.source}</p>
                </div>
                <time>Il y a 6 j</time>
              </div>
            </div>
          )}

          {missingShareLink && (
            <div className={styles.dialogError} role="alert">
              <CircleAlert size={16} />
              Le lien de signature de ce devis n’est pas encore disponible.
              Rouvrez la fiche dans quelques instants : sans ce lien, le client
              ne pourrait pas signer en ligne.
            </div>
          )}

          {error && (
            <div className={styles.dialogError} role="alert">
              <CircleAlert size={16} />
              {error}
            </div>
          )}

          <footer className={styles.quickDialogFooter}>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={onClose}
              disabled={isPending}
            >
              {isHistoryDialog ? "Fermer" : "Annuler"}
            </button>
            {isEmailDialog && (
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => setPreviewOpen((value) => !value)}
              >
                <FileText size={14} />
                {previewOpen ? "Masquer l’aperçu" : "Prévisualiser"}
              </button>
            )}
            {!isHistoryDialog && (
              <button
                type="submit"
                className={styles.dialogPrimaryButton}
                disabled={
                  isPending ||
                  missingShareLink ||
                  (useTemplate && templateQuery.isLoading) ||
                  (action.primaryKind === "mark-lost" &&
                    lead.leadStatus === "a_relancer" &&
                    !hasValidQuoteId)
                }
              >
                {isEmailDialog ? <Send size={15} /> : <Check size={15} />}
                {isPending ? "Traitement…" : copy.submitLabel}
              </button>
            )}
          </footer>
        </form>
      </section>
    </div>
  );
}
