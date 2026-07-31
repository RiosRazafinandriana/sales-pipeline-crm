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
import type { CallOutcome } from "../commercialDashboard.api";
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
  appointmentType?: AppointmentType;
  phone?: string;
  toast: string;
  mockOnly?: boolean;
  call?: {
    outcome: CallOutcome | "messagerie";
    content: string;
    resultingLeadStatus?: LeadStatus;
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
  { value: "intéressé", label: "Continuer la qualification" },
  { value: "devis_a_envoyer", label: "Créer ou ajuster un devis" },
  { value: "a_recontacter", label: "Planifier un rappel" },
  { value: "acquis", label: "Le client accepte" },
  { value: "perdu", label: "Classer comme perdu" },
];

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

function getDialogCopy(action: CommercialAction): {
  eyebrow: string;
  title: string;
  description: string;
  submitLabel: string;
} {
  switch (action.primaryKind) {
    case "take-lead":
      return {
        eyebrow: "Prise en charge",
        title: "Démarrer la qualification",
        description:
          "Le lead passera en qualification et restera accessible dans le pipeline.",
        submitLabel: "Prendre en charge",
      };
    case "call":
      return {
        eyebrow: "Compte rendu d’appel",
        title: "Quel est le résultat de l’appel ?",
        description:
          "Le résultat détermine automatiquement la prochaine action proposée.",
        submitLabel: "Enregistrer le résultat",
      };
    case "send-quote":
      return {
        eyebrow: "Envoi rapide",
        title: "Vérifier et envoyer le devis",
        description:
          "Contrôlez le destinataire, le message et le document avant l’envoi.",
        submitLabel: "Envoyer le devis",
      };
    case "validate-follow-up":
      return {
        eyebrow: "Validation humaine",
        title: "Relance prête à être envoyée",
        description:
          "Le contenu a été préparé automatiquement. Vous gardez le contrôle de l’envoi.",
        submitLabel: "Valider et envoyer",
      };
    case "process-response":
      return {
        eyebrow: "Réponse client",
        title: "Traiter la réponse reçue",
        description:
          "Choisissez la prochaine étape commerciale après lecture du message.",
        submitLabel: "Appliquer la prochaine étape",
      };
    case "fix-phone":
      return {
        eyebrow: "Coordonnées",
        title: "Corriger le numéro du prospect",
        description:
          "La modification est simulée côté frontend tant qu’aucun endpoint dédié n’est disponible.",
        submitLabel: "Enregistrer le numéro",
      };
    case "prepare-appointment":
      return {
        eyebrow: "Rendez-vous",
        title: "Préparer le prochain rendez-vous",
        description:
          "Centralisez l’échéance et les points à aborder avec le prospect.",
        submitLabel: "Enregistrer le rendez-vous",
      };
    case "quote-tracking":
      return {
        eyebrow: "Suivi du devis",
        title: "Chronologie commerciale",
        description:
          "Retrouvez les derniers événements et préparez la prochaine relance.",
        submitLabel: "Fermer",
      };
    default:
      return {
        eyebrow: "Historique",
        title: "Activité du lead",
        description: "Consultez les informations utiles avant d’agir.",
        submitLabel: "Fermer",
      };
  }
}

export function QuickActionDialog({
  lead,
  action,
  isPending,
  error,
  onClose,
  onComplete,
}: QuickActionDialogProps) {
  const [callOutcome, setCallOutcome] = useState<
    CallOutcome | "messagerie"
  >("a_repondu");
  const [nextStatus, setNextStatus] = useState<LeadStatus>(
    action.primaryKind === "process-response" ? "acquis" : "intéressé",
  );
  const [reminderAt, setReminderAt] = useState(defaultReminder);
  const [notes, setNotes] = useState("");
  const [phone, setPhone] = useState(lead.phone);
  const [recipient, setRecipient] = useState(lead.email);
  const [subject, setSubject] = useState(
    action.primaryKind === "validate-follow-up"
      ? `Suite à notre proposition ${lead.quote?.number ?? ""}`.trim()
      : `Votre proposition commerciale ${lead.quote?.number ?? ""}`.trim(),
  );
  const [message, setMessage] = useState(
    action.primaryKind === "validate-follow-up"
      ? `Bonjour ${lead.company},\n\nAvez-vous eu le temps de consulter notre proposition ? Je reste disponible pour répondre à vos questions.\n\nBien cordialement,`
      : `Bonjour ${lead.company},\n\nVous trouverez ci-joint notre proposition commerciale. Je reste à votre disposition pour en échanger.\n\nBien cordialement,`,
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
  const copy = getDialogCopy(action);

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
          status: "intéressé",
          toast: `${lead.company} est maintenant en qualification.`,
        });
        return;

      case "call": {
        const needsReminder =
          callOutcome === "nrp" || callOutcome === "messagerie";
        const resultingLeadStatus =
          callOutcome === "a_repondu"
            ? nextStatus
            : needsReminder
              ? "a_recontacter"
              : undefined;

        await onComplete({
          status: resultingLeadStatus,
          appointmentAt: needsReminder ? reminderIso : undefined,
          toast:
            callOutcome === "a_repondu"
              ? "Appel enregistré et prochaine étape appliquée."
              : callOutcome === "non_attribué"
                ? "Le numéro est signalé comme non attribué."
                : "Rappel programmé dans Mes actions.",
          mockOnly: callOutcome === "messagerie",
          call: {
            outcome: callOutcome,
            content:
              notes.trim() ||
              (callOutcome === "nrp"
                ? "Tentative NRP à rappeler"
                : "Compte rendu d’appel"),
            resultingLeadStatus,
            recontactDate: needsReminder ? reminderIso : undefined,
          },
        });
        return;
      }

      case "send-quote":
        await onComplete({
          status: "devis_envoyé",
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
          status: "devis_envoyé",
          toast: "La relance a été validée et envoyée.",
          mockOnly: true,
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
          appointmentAt:
            nextStatus === "a_recontacter" ? reminderIso : undefined,
          toast: "La réponse client a été traitée.",
          mockOnly: true,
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
          status: "a_recontacter",
          appointmentAt: reminderIso,
          appointmentType,
          toast: "Le rendez-vous a été ajouté à Mes actions.",
          mockOnly: true,
        });
        return;

      default:
        onClose();
    }
  };

  const isEmailDialog =
    action.primaryKind === "send-quote" ||
    action.primaryKind === "validate-follow-up";
  const isHistoryDialog =
    action.primaryKind === "quote-tracking" ||
    action.primaryKind === "view-history";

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
                    {NEXT_STEPS.filter(
                      (step) =>
                        step.value !== "acquis" ||
                        lead.leadStatus === "a_repondu",
                    ).map((step) => (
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
                  <Mail size={15} /> Réponse reçue aujourd’hui
                </span>
                <p>
                  Bonjour, merci pour votre proposition. Nous souhaitons avancer
                  et échanger sur les dernières modalités avant validation.
                </p>
              </div>
              <fieldset className={styles.choiceFieldset}>
                <legend>Prochaine étape</legend>
                <div className={styles.nextStepGrid}>
                  {NEXT_STEPS.map((step) => (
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
              {nextStatus === "a_recontacter" && (
                <label className={styles.inputLabel}>
                  Date du rappel
                  <input
                    type="datetime-local"
                    value={reminderAt}
                    onChange={(event) => setReminderAt(event.target.value)}
                    required
                  />
                </label>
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
                disabled={isPending}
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
