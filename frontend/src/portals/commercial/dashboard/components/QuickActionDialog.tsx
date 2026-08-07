import {
  BriefcaseBusiness,
  CalendarDays,
  Check,
  CircleAlert,
  Clock3,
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
    to: string;
    subject: string;
    body: string;
    htmlBody?: string;
    attachments: File[];
  };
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
  const mailAccountQuery = useMailAccount();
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
  const [lossCommunication, setLossCommunication] =
    useState<TransitionCommunicationStatus>("a_repondu");
  const [phone, setPhone] = useState(lead.phone);
  const [recipient, setRecipient] = useState(lead.email);
  const [subject, setSubject] = useState(
    action.primaryKind === "validate-follow-up"
      ? `Suite à notre proposition ${lead.quote?.number ?? ""}`.trim()
      : `Votre proposition commerciale ${lead.quote?.number ?? ""}`.trim(),
  );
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
  const [previewOpen, setPreviewOpen] = useState(false);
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
  const renderedTemplate = useMemo(
    () =>
      mailTemplate
        ? renderMailTemplate(mailTemplate, templateValues)
        : undefined,
    [mailTemplate, templateValues],
  );
  const effectiveSubject = templateActive
    ? (renderedTemplate?.subject ?? "")
    : subject;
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

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending) return;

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
        if (templateActive && renderedTemplate) {
          if (
            renderedTemplate.missingVariables.length > 0 ||
            renderedTemplate.unresolvedKeys.length > 0
          ) {
            setTemplateValidationError(
              "Renseignez toutes les variables obligatoires avant l’envoi.",
            );
            return;
          }
        }
        await onComplete({
          status: "devis_envoyé",
          transitionPayload: { quoteId: lead.quote?.id },
          toast: `Le devis ${lead.quote?.number ?? ""} a été envoyé.`.trim(),
          email: {
            to: recipient,
            subject: effectiveSubject,
            body: templateActive ? (renderedTemplate?.textBody ?? "") : message,
            htmlBody: templateActive ? renderedTemplate?.htmlBody : undefined,
            attachments,
          },
        });
        return;

      case "validate-follow-up":
        if (templateActive && renderedTemplate) {
          if (
            renderedTemplate.missingVariables.length > 0 ||
            renderedTemplate.unresolvedKeys.length > 0
          ) {
            setTemplateValidationError(
              "Renseignez toutes les variables obligatoires avant l’envoi.",
            );
            return;
          }
        }
        await onComplete({
          toast:
            "La relance a été validée et envoyée. La carte reste à relancer.",
          email: {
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
          mockOnly: lead.leadStatus !== "en_qualification",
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

        <form className={styles.quickDialogForm} onSubmit={submit}>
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
                        setTemplateValidationError(null);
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
                      setSubject(event.target.value);
                      setTemplateValidationError(null);
                    }}
                    readOnly={templateActive}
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

              {templateActive && (
                <section className={styles.mailVariablesPanel}>
                  <header>
                    <div>
                      <strong>Personnaliser le message</strong>
                      <small>
                        Ces valeurs remplacent les variables uniquement pour cet
                        envoi.
                      </small>
                    </div>
                    <span>{templateVariables.length} champ(s)</span>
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
                          templateValues[variable.key] ??
                          variable.defaultValue ??
                          "";
                        const updateValue = (nextValue: string) => {
                          setTemplateValues((current) => ({
                            ...current,
                            [variable.key]: nextValue,
                          }));
                          setTemplateValidationError(null);
                        };

                        return (
                          <label
                            key={variable.key}
                            className={styles.mailVariableField}
                          >
                            <span>
                              <strong>{variable.label}</strong>
                              <code>{`{{${variable.key}}}`}</code>
                              {variable.required && <em>Obligatoire</em>}
                            </span>
                            {variable.type === "textarea" ? (
                              <textarea
                                value={value}
                                onChange={(event) =>
                                  updateValue(event.target.value)
                                }
                                rows={3}
                                required={variable.required}
                                placeholder={`Renseigner ${variable.label.toLowerCase()}`}
                              />
                            ) : (
                              <input
                                type={variable.type}
                                value={value}
                                onChange={(event) =>
                                  updateValue(event.target.value)
                                }
                                required={variable.required}
                                placeholder={`Renseigner ${variable.label.toLowerCase()}`}
                              />
                            )}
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

              {previewOpen && (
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
