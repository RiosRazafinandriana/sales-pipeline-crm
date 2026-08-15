import {
  AlertCircle,
  CalendarClock,
  Check,
  Clock3,
  FileText,
  LoaderCircle,
  MailCheck,
  Plus,
  Paperclip,
  Pause,
  RotateCcw,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useState,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useProject } from "@/app/providers/useProject";
import { getCommercialQuotePublicLink } from "@/features/quotes/api/quote.api";
import {
  useFollowUps,
  usePostponeFollowUp,
  useSendFollowUp,
  useSkipFollowUp,
} from "@/features/follow-ups/api/follow-ups.queries";
import type { FollowUpTask } from "@/features/follow-ups/model/follow-up.types";
import { compareFollowUpPriority } from "@/features/follow-ups/model/follow-up.utils";
import { useMailAccounts } from "@/features/mail-account/api/mailAccount.queries";
import {
  formatMailAttachmentSize,
  getMailAttachmentIdentity,
  getMailAttachmentSelectionError,
  MAIL_ATTACHMENT_ACCEPT,
} from "@/features/mail-account/lib/mailAttachments";
import { useMailTemplate } from "@/features/mail-templates/api/mailTemplate.queries";
import {
  getUsedMailTemplateVariables,
  renderMailTemplate,
} from "@/features/mail-templates/lib/mailTemplateRenderer";
import styles from "./AutomationsPage.module.css";

type QueueTab = "approval" | "scheduled" | "history";
type Decision = { task: FollowUpTask; kind: "postpone" | "skip" };

function formatDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatFollowUpDelay(delayDays: number | null | undefined) {
  if (typeof delayDays !== "number" || Number.isNaN(delayDays)) {
    return "Relance";
  }

  return delayDays > 0 ? `J${delayDays}` : "J0";
}

function formatFollowUpBadge(task: FollowUpTask) {
  return `Relance ${formatFollowUpDelay(task.delayDays)}`;
}

function toLocalInput(date: Date) {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function errorMessage(error: unknown, fallback: string) {
  if (
    error &&
    typeof error === "object" &&
    "response" in error &&
    error.response &&
    typeof error.response === "object" &&
    "data" in error.response
  ) {
    const data = error.response.data as { message?: string; error?: string };
    return data.message ?? data.error ?? fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

function StatusPill({ task }: { task: FollowUpTask }) {
  const labels = {
    scheduled: "Planifiée",
    pending_approval: "À valider",
    sending: "Envoi en cours",
    sent: "Envoyée",
    skipped: "Ignorée",
    cancelled: "Arrêtée",
  } as const;
  return <span className={`${styles.status} ${styles[task.status]}`}>{labels[task.status]}</span>;
}

function QueueCard({
  task,
  onCompose,
  onDecision,
}: {
  task: FollowUpTask;
  onCompose: (task: FollowUpTask) => void;
  onDecision: (decision: Decision) => void;
}) {
  return (
    <article className={styles.queueCard}>
      <div className={styles.queueRail} />
      <div className={styles.queueMain}>
        <header>
          <div>
            <span className={`${styles.followUpBadge} ${styles[task.status]}`}>
              {formatFollowUpBadge(task)}
            </span>
            <span className={styles.stepName}>{task.stepLabel}</span>
            <h3>{task.leadName}</h3>
            <p>{task.leadEmail ?? "Adresse e-mail manquante"}</p>
          </div>
          <StatusPill task={task} />
        </header>
        <div className={styles.taskMeta}>
          <span><FileText size={14} /> {task.quoteNumber}</span>
          <span><Clock3 size={14} /> {formatDate(task.scheduledAt)}</span>
        </div>
        {task.lastError && (
          <div className={styles.taskError}><AlertCircle size={14} /> {task.lastError}</div>
        )}
        {task.skipReason && <p className={styles.skipReason}>Motif : {task.skipReason}</p>}
        {task.status === "pending_approval" && (
          <footer>
            <button className={styles.primaryAction} type="button" onClick={() => onCompose(task)}>
              <Send size={15} /> Préparer et valider
            </button>
            <button type="button" onClick={() => onDecision({ task, kind: "postpone" })}>
              <CalendarClock size={15} /> Reporter
            </button>
            <button type="button" onClick={() => onDecision({ task, kind: "skip" })}>
              <Pause size={15} /> Ignorer
            </button>
          </footer>
        )}
      </div>
    </article>
  );
}

function DecisionDialog({
  decision,
  projectId,
  onClose,
}: {
  decision: Decision;
  projectId: string;
  onClose: () => void;
}) {
  const postpone = usePostponeFollowUp(projectId);
  const skip = useSkipFollowUp(projectId);
  const [scheduledAt, setScheduledAt] = useState(() =>
    toLocalInput(new Date(Date.now() + 24 * 60 * 60 * 1000)),
  );
  const [reason, setReason] = useState("");
  const pending = postpone.isPending || skip.isPending;
  const error = postpone.error ?? skip.error;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (decision.kind === "postpone") {
      await postpone.mutateAsync({
        id: decision.task.id,
        scheduledAt: new Date(scheduledAt).toISOString(),
      });
    } else {
      await skip.mutateAsync({ id: decision.task.id, reason });
    }
    onClose();
  };

  return (
    <div className={styles.backdrop} role="presentation">
      <form className={styles.decisionDialog} onSubmit={submit}>
        <button className={styles.close} type="button" onClick={onClose}><X size={18} /></button>
        <span className={styles.modalEyebrow}>Gestion de l’échéance</span>
        <h2>{decision.kind === "postpone" ? "Reporter cette relance" : "Ignorer cette étape"}</h2>
        <p>{decision.task.leadName} · {decision.task.quoteNumber}</p>
        {decision.kind === "postpone" ? (
          <label className={styles.modalField}>
            <span>Nouvelle date et heure</span>
            <input type="datetime-local" required value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} />
          </label>
        ) : (
          <label className={styles.modalField}>
            <span>Motif interne</span>
            <textarea required maxLength={500} value={reason} placeholder="Pourquoi cette relance n’est-elle pas pertinente ?" onChange={(event) => setReason(event.target.value)} />
          </label>
        )}
        {error && <div className={styles.inlineError}><AlertCircle size={15} />{errorMessage(error, "Action impossible.")}</div>}
        <footer>
          <button type="button" onClick={onClose}>Annuler</button>
          <button className={styles.confirmButton} type="submit" disabled={pending || (decision.kind === "skip" && !reason.trim())}>
            {pending ? <LoaderCircle className={styles.spin} size={16} /> : <Check size={16} />}
            Confirmer
          </button>
        </footer>
      </form>
    </div>
  );
}

function FollowUpComposer({
  task,
  projectId,
  onClose,
}: {
  task: FollowUpTask;
  projectId: string;
  onClose: () => void;
}) {
  const template = useMailTemplate(projectId, "followup");
  const account = useMailAccounts(task.projectId);
  const send = useSendFollowUp(projectId);
  const publicQuoteLinkQuery = useQuery({
    queryKey: ["commercial-quote-public-link", task.quoteId],
    queryFn: () => getCommercialQuotePublicLink(task.quoteId),
    enabled: Boolean(task.quoteId),
    staleTime: 5 * 60_000,
  });
  const [valueOverrides, setValueOverrides] = useState<Record<string, string>>({});
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const variables = template.data ? getUsedMailTemplateVariables(template.data) : [];
  const automaticValues = Object.fromEntries(
    [
      ["lead_name", task.leadName],
      ["client_name", task.leadName],
      ["company_name", task.leadName],
      ["client_email", task.leadEmail ?? ""],
      ["quote_number", task.quoteNumber],
      ["public_url", publicQuoteLinkQuery.data?.publicUrl ?? ""],
      ["quote_url", publicQuoteLinkQuery.data?.publicUrl ?? ""],
    ].filter(([, value]) => typeof value === "string" && value.trim().length > 0),
  );
  const values = Object.fromEntries(
    variables.map((variable) => [
      variable.key,
      valueOverrides[variable.key]
        ?? automaticValues[variable.key]
        ?? variable.defaultValue
        ?? "",
    ]),
  );
  const rendered = template.data ? renderMailTemplate(template.data, values) : null;

  useEffect(() => {
    if (!template.data || variables.length === 0) return;
    setValueOverrides((current) => {
      const next = { ...current };
      let changed = false;
      for (const variable of variables) {
        if (
          next[variable.key] == null ||
          String(next[variable.key]).trim().length === 0
        ) {
          const automatic = automaticValues[variable.key] ?? variable.defaultValue ?? "";
          if (automatic.trim().length > 0) {
            next[variable.key] = automatic;
            changed = true;
          }
        }
      }
      return changed ? next : current;
    });
  }, [automaticValues, template.data, variables]);

  const selectAttachments = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...attachments, ...Array.from(event.target.files ?? [])];
    event.target.value = "";
    const error = getMailAttachmentSelectionError(files);
    if (error) return setAttachmentError(error);
    setAttachments(files);
    setAttachmentError(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const finalSubject = rendered?.subject ?? subject;
    const finalBody = rendered?.textBody ?? body;
    await send.mutateAsync({
      id: task.id,
      input: {
        subject: finalSubject,
        body: finalBody,
        htmlBody: rendered?.htmlBody,
        attachments,
      },
    });
    onClose();
  };

  const missing = rendered?.missingVariables.length ?? 0;
  const followUpAccountId = account.data?.assignments.follow_ups;
  const connected = account.data?.accounts.some(
    (item) => item.id === followUpAccountId && item.connected,
  ) === true;
  const valid = template.data
    ? missing === 0 && Boolean(rendered?.subject.trim() && rendered?.textBody.trim())
    : Boolean(subject.trim() && body.trim());

  return (
    <div className={styles.backdrop} role="presentation">
      <form className={styles.composerDialog} onSubmit={submit}>
        <header className={styles.composerHeader}>
          <div className={styles.composerMark}><MailCheck size={20} /></div>
          <div>
            <span>Relance à valider</span>
            <h2>{task.leadName}</h2>
            <p>{task.stepLabel} · {task.quoteNumber}</p>
          </div>
          <button className={styles.close} type="button" onClick={onClose}><X size={18} /></button>
        </header>

        <div className={styles.recipientBar}>
          <span>Destinataire</span><strong>{task.leadEmail ?? "E-mail manquant"}</strong>
          {connected ? <span className={styles.connectionStatus}><ShieldCheck size={13} /> Gmail prêt</span> : <Link to="/commercial/settings/mail">Connecter Gmail</Link>}
        </div>

        {template.isLoading ? (
          <div className={styles.loading}><LoaderCircle /> Chargement du modèle…</div>
        ) : template.data ? (
          <div className={styles.composerBody}>
            <section className={styles.variablePanel}>
              <div className={styles.sectionTitle}>
                <span>01</span><div><strong>Variables du message</strong><small>Renseignez uniquement les données utiles à cet envoi.</small></div>
              </div>
              <div className={styles.variableGrid}>
                {variables.map((variable) => (
                  <label key={variable.key}>
                    <span>{variable.label}{variable.required && " *"}</span>
                    {variable.type === "textarea" ? (
                      <textarea value={values[variable.key] ?? ""} onChange={(event) => setValueOverrides((current) => ({ ...current, [variable.key]: event.target.value }))} />
                    ) : (
                      <input type={variable.type === "url" ? "url" : variable.type === "email" ? "email" : variable.type === "date" ? "date" : variable.type === "number" ? "number" : "text"} value={values[variable.key] ?? ""} onChange={(event) => setValueOverrides((current) => ({ ...current, [variable.key]: event.target.value }))} />
                    )}
                  </label>
                ))}
                {variables.length === 0 && <p className={styles.noVariables}><Check size={15} /> Ce modèle ne demande aucune variable.</p>}
              </div>
            </section>
            <section className={styles.previewPanel}>
              <div className={styles.sectionTitle}><span>02</span><div><strong>Aperçu final</strong><small>Le client recevra exactement ce contenu.</small></div></div>
              <div className={styles.subjectPreview}><span>Objet</span><strong>{rendered?.subject}</strong></div>
              <iframe title="Aperçu de la relance" srcDoc={rendered?.htmlBody} sandbox="" />
            </section>
          </div>
        ) : (
          <div className={styles.manualComposer}>
            <div className={styles.templateMissing}>
              <AlertCircle size={17} />
              <span>Aucun modèle de relance configuré. Vous pouvez écrire librement ou <Link to="/commercial/settings/mail-templates">créer un modèle</Link>.</span>
            </div>
            <label><span>Objet</span><input required maxLength={200} value={subject} onChange={(event) => setSubject(event.target.value)} /></label>
            <label><span>Message</span><textarea required maxLength={50_000} value={body} onChange={(event) => setBody(event.target.value)} /></label>
          </div>
        )}

        <section className={styles.attachments}>
          <div><Paperclip size={16} /><span><strong>Pièces jointes facultatives</strong><small>Ajoutées manuellement à cette relance uniquement.</small></span></div>
          <label><Plus size={14} /> Ajouter<input type="file" multiple accept={MAIL_ATTACHMENT_ACCEPT} onChange={selectAttachments} /></label>
          {attachments.map((file) => (
            <span className={styles.fileChip} key={getMailAttachmentIdentity(file)}>
              {file.name} · {formatMailAttachmentSize(file.size)}
              <button type="button" onClick={() => setAttachments((current) => current.filter((item) => item !== file))}><X size={12} /></button>
            </span>
          ))}
        </section>

        {(attachmentError || send.error || template.error) && (
          <div className={styles.inlineError}><AlertCircle size={16} />
            {attachmentError ?? errorMessage(send.error ?? template.error, "L’envoi n’a pas pu être préparé.")}
          </div>
        )}

        <footer className={styles.composerFooter}>
          <div><MailCheck size={16} /><span><strong>Envoi contrôlé</strong><small>L’historique sera ajouté automatiquement au lead.</small></span></div>
          <button type="button" onClick={onClose}>Annuler</button>
          <button className={styles.sendButton} type="submit" disabled={!valid || !connected || !task.leadEmail || send.isPending}>
            {send.isPending ? <LoaderCircle className={styles.spin} size={16} /> : <Send size={16} />}
            Valider et envoyer
          </button>
        </footer>
      </form>
    </div>
  );
}

export default function AutomationsPage() {
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const tasks = useFollowUps(currentProject?.id);
  const [tab, setTab] = useState<QueueTab>("approval");
  const [composerTask, setComposerTask] = useState<FollowUpTask | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const all = [...(tasks.data ?? [])].sort(compareFollowUpPriority);
  const counts = {
    approval: all.filter((task) => ["pending_approval", "sending"].includes(task.status)).length,
    scheduled: all.filter((task) => task.status === "scheduled").length,
    sent: all.filter((task) => task.status === "sent").length,
    history: all.filter((task) => ["sent", "skipped", "cancelled"].includes(task.status)).length,
  };
  const visible = all.filter((task) =>
    tab === "approval"
      ? ["pending_approval", "sending"].includes(task.status)
      : tab === "scheduled"
        ? task.status === "scheduled"
        : ["sent", "skipped", "cancelled"].includes(task.status),
  );

  useEffect(() => {
    const followUpId = searchParams.get("followUpId");
    if (!followUpId || !tasks.data) return;
    const target = tasks.data.find((task) => task.id === followUpId);
    if (!target) return;

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("followUpId");
    setSearchParams(nextParams, { replace: true });

    const timer = window.setTimeout(() => {
      if (target.status === "pending_approval") {
        setTab("approval");
        setComposerTask(target);
      } else if (target.status === "scheduled") {
        setTab("scheduled");
      } else {
        setTab("history");
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [searchParams, setSearchParams, tasks.data]);

  if (!currentProject) return null;

  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <span className={styles.heroEyebrow}>Relances commerciales</span>
          <h1>Suivi des relances</h1>
          <p>Consultez les prochaines échéances et validez chaque message avant son envoi.</p>
        </div>
        <div className={styles.validationNotice}>
          <span><ShieldCheck size={20} /></span>
          <div>
            <strong>Validation avant envoi</strong>
            <small>Aucun message n’est envoyé automatiquement.</small>
          </div>
        </div>
      </section>

      <section className={styles.metrics}>
        <article className={counts.approval ? styles.metricAttention : ""}><span className={styles.metricIcon}><ShieldCheck size={19} /></span><div><small>À valider</small><strong>{counts.approval}</strong></div><span className={`${styles.metricTag} ${counts.approval ? styles.urgent : ""}`}>{counts.approval ? "À traiter" : "À jour"}</span></article>
        <article><span className={styles.metricIcon}><CalendarClock size={19} /></span><div><small>Planifiées</small><strong>{counts.scheduled}</strong></div><span className={styles.metricTag}>À venir</span></article>
        <article><span className={styles.metricIcon}><MailCheck size={19} /></span><div><small>Envoyées</small><strong>{counts.sent}</strong></div><span className={styles.metricTag}>Terminées</span></article>
      </section>

      <div className={styles.workspace}>
        <section className={styles.queuePanel}>
          <header className={styles.panelHeader}>
            <div className={styles.panelIcon}><MailCheck size={18} /></div>
            <div><span>Projet actif</span><h2>Relances de {currentProject.name}</h2></div>
            <button className={styles.refresh} type="button" onClick={() => void tasks.refetch()} disabled={tasks.isFetching}><RotateCcw className={tasks.isFetching ? styles.spin : ""} size={15} /> Actualiser</button>
          </header>
          <nav className={styles.tabs}>
            {([
              ["approval", "À valider", counts.approval],
              ["scheduled", "Planifiées", counts.scheduled],
              ["history", "Historique", counts.history],
            ] as const).map(([value, label, count]) => (
              <button key={value} type="button" className={tab === value ? styles.activeTab : ""} onClick={() => setTab(value)}>{label}<span>{count}</span></button>
            ))}
          </nav>
          <div className={styles.queueList}>
            {tasks.isLoading && <div className={styles.loading}><LoaderCircle /> Chargement des relances…</div>}
            {tasks.error && <div className={styles.inlineError}><AlertCircle size={16} />{errorMessage(tasks.error, "Impossible de charger les relances.")}</div>}
            {visible.map((task) => <QueueCard key={task.id} task={task} onCompose={setComposerTask} onDecision={setDecision} />)}
            {!tasks.isLoading && visible.length === 0 && (
              <div className={styles.emptyQueue}>
                <span>{tab === "approval" ? <ShieldCheck size={24} /> : tab === "scheduled" ? <CalendarClock size={24} /> : <MailCheck size={24} />}</span>
                <strong>{tab === "approval" ? "Aucune validation en attente" : tab === "scheduled" ? "Aucune échéance planifiée" : "Aucune relance traitée"}</strong>
                <p>{tab === "approval" ? "La file est à jour. Les prochaines relances apparaîtront automatiquement." : tab === "scheduled" ? "Les prochaines relances apparaîtront ici après leur planification." : "Les relances envoyées, ignorées ou annulées apparaîtront ici."}</p>
              </div>
            )}
          </div>
        </section>
      </div>

      {composerTask && <FollowUpComposer task={composerTask} projectId={projectId} onClose={() => setComposerTask(null)} />}
      {decision && <DecisionDialog decision={decision} projectId={projectId} onClose={() => setDecision(null)} />}
    </main>
  );
}
