import {
  BriefcaseBusiness,
  CalendarDays,
  Check,
  CircleAlert,
  Clock3,
  FileText,
  Mail,
  MessageSquareText,
  Phone,
  Search,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { resolvePublicQuoteShareUrl } from "@/features/quotes/lib/publicQuoteUrl";
import type { CallOutcome } from "../commercialDashboard.api";
import {
  canApplyCommercialKanbanTransition,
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
  const publicQuoteShareUrl = resolvePublicQuoteShareUrl(
    lead.quote?.publicUrl,
  );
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
      : `Bonjour ${lead.company},\n\nVous trouverez ci-joint notre proposition commerciale. Je reste à votre disposition pour en échanger.${consultationLine}\n\nBien cordialement,`,
  );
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
  const copy = getCommercialDialogCopy(action);
  const dialogBehavior = getCommercialDialogBehavior(action);
  const callNextSteps = NEXT_STEPS.filter((step) => {
    if (step.value === lead.leadStatus) return true;
    return canApplyCommercialKanbanTransition(lead.leadStatus, step.value);
  });
  const quoteResponse = lead.interactions.find(
    (interaction) => interaction.type === "reponse_devis",
  );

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
          canApplyCommercialKanbanTransition(
            lead.leadStatus,
            "a_recontacter",
          );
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
                ...(targetStatus === "perdu" ||
                targetStatus === "a_recontacter"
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
        await onComplete({
          status: "devis_envoyé",
          transitionPayload: { quoteId: lead.quote?.id },
          toast: `Le devis ${lead.quote?.number ?? ""} a été envoyé.`.trim(),
          email: {
            to: recipient,
            subject,
            body: message,
          },
        });
        return;

      case "validate-follow-up":
        await onComplete({
          toast: "La relance a été validée et envoyée. La carte reste à relancer.",
          email: {
            to: recipient,
            subject,
            body: message,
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
        await onComplete({
          appointmentAt: reminderIso,
          appointmentType,
          toast: "Le rendez-vous a été ajouté sans créer de rappel téléphonique.",
          mockOnly: true,
        });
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

  const isEmailDialog = dialogBehavior.isEmailDialog;
  const isHistoryDialog = dialogBehavior.isHistoryDialog;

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
                          setCallOutcome(
                            value as CallOutcome | "messagerie",
                          )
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

              {(callOutcome === "nrp" ||
                callOutcome === "messagerie") && (
                <div className={styles.reminderPanel}>
                  <label>Quand souhaitez-vous rappeler ?</label>
                  <div className={styles.presetRow}>
                    <button type="button" onClick={() => applyReminderPreset(2)}>
                      Dans 2 h
                    </button>
                    <button type="button" onClick={() => applyReminderPreset(4)}>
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
                    value={subject}
                    onChange={(event) => setSubject(event.target.value)}
                    required
                  />
                </label>
                <label className={styles.inputLabel}>
                  Message
                  <textarea
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    rows={7}
                    required
                  />
                </label>
              </div>

              {lead.quote && (
                <div className={styles.attachmentRow}>
                  <span>
                    <FileText size={17} />
                  </span>
                  <div>
                    <strong>{lead.quote.fileName}</strong>
                    <small>
                      {lead.quote.number} · PDF joint à la proposition
                    </small>
                  </div>
                  <Check size={16} />
                </div>
              )}

              {previewOpen && (
                <div className={styles.emailPreview}>
                  <span>Aperçu du message</span>
                  <strong>{subject}</strong>
                  <p>{message}</p>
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
              {lead.leadStatus === "a_repondu" ? (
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
              <label className={styles.inputLabel}>
                Motif ou note interne
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Précisez pourquoi cette opportunité est clôturée…"
                  rows={4}
                />
              </label>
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
              <label className={styles.inputLabel}>
                Objectif et points à préparer
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={4}
                  placeholder="Décideurs présents, objections à lever, proposition à présenter…"
                />
              </label>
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
                disabled={isPending || missingShareLink}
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
