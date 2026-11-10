import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  LoaderCircle,
  Mail,
  Plus,
  Repeat2,
  RotateCcw,
  Send,
  ShieldCheck,
  Users,
  Phone,
} from "lucide-react";
import { useEffect } from "react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useProject } from "@/app/providers/useProject";
import {
  useAssignProjectMailAccountUsage,
  useProjectGoogleAuthorization,
  useProjectMailAccounts,
  useUnassignProjectMailAccountUsage,
} from "@/features/mail-account/api/mailAccount.queries";
import {
  getMailApiErrorMessage,
  type MailAccountUsage,
} from "@/features/mail-account/api/mailAccount.api";
import styles from "./ClientSettingsPage.module.css";
import { updateProjectCallingMode } from "@/entities/project/api/project.api";

const USAGES: Array<{
  value: MailAccountUsage;
  label: string;
  description: string;
  icon: typeof Mail;
}> = [
  {
    value: "general",
    label: "Compte général",
    description: "Messages partagés du projet",
    icon: Send,
  },
  {
    value: "quotes",
    label: "Devis",
    description: "Envoi des propositions commerciales",
    icon: FileText,
  },
  {
    value: "follow_ups",
    label: "Relances",
    description: "Relances validées par les commerciaux",
    icon: Repeat2,
  },
  {
    value: "calendar",
    label: "Google Calendar",
    description: "Agenda partagé et rendez-vous",
    icon: CalendarDays,
  },
];

function formatDate(value: string | null): string {
  if (!value) return "Jamais vérifié";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date inconnue";
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function ClientSettingsPage() {
  const [searchParams] = useSearchParams();
  const { currentProject, projects, selectProject, updateProject } = useProject();
  const [callingPending, setCallingPending] = useState(false);
  const [callingError, setCallingError] = useState<string | null>(null);
  const callbackProjectId = searchParams.get("projectId");
  const callbackStatus = searchParams.get("status");

  useEffect(() => {
    if (
      callbackProjectId &&
      callbackProjectId !== currentProject?.id &&
      projects.some((project) => project.id === callbackProjectId)
    ) {
      selectProject(callbackProjectId);
    }
  }, [callbackProjectId, currentProject?.id, projects, selectProject]);

  const projectId = callbackProjectId ?? currentProject?.id;
  const configuration = useProjectMailAccounts(projectId);
  const authorization = useProjectGoogleAuthorization();
  const assign = useAssignProjectMailAccountUsage();
  const unassign = useUnassignProjectMailAccountUsage();
  const accounts = configuration.data?.accounts ?? [];
  const assignments = configuration.data?.assignments;
  const actionError = authorization.error ?? assign.error ?? unassign.error;

  const connectGoogle = async () => {
    if (!projectId) return;
    try {
      const url = await authorization.mutateAsync(projectId);
      window.location.assign(url);
    } catch {
      // Le message de la mutation reste visible dans la page.
    }
  };

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>Paramètres du projet</span>
          <h1>Messagerie partagée</h1>
          <p>
            Centralisez les envois de l’équipe avec une adresse commune, sans
            retirer aux commerciaux leurs comptes personnels.
          </p>
        </div>
        <button
          className={styles.connectButton}
          type="button"
          disabled={!projectId || authorization.isPending}
          onClick={connectGoogle}
        >
          {authorization.isPending ? (
            <LoaderCircle className={styles.spinner} size={16} />
          ) : (
            <Plus size={16} />
          )}
          Ajouter une adresse Google
          <ExternalLink size={13} />
        </button>
      </header>

      <div className={styles.projectBar}>
        <span className={styles.projectIcon}><Users size={17} /></span>
        <span>
          <small>Configuration appliquée au projet</small>
          <strong>{currentProject?.name ?? "Aucun projet sélectionné"}</strong>
        </span>
        <span className={styles.sharedBadge}><ShieldCheck size={13} /> Partagé avec l’équipe</span>
      </div>

      {projectId && currentProject && (
        <section className={styles.callingPanel}>
          <span className={styles.callingIcon}><Phone size={18} /></span>
          <span>
            <strong>Téléphonie du projet</strong>
            <small>Choisissez le parcours utilisé par tous les commerciaux de ce projet.</small>
          </span>
          <select
            value={currentProject.callingMode}
            disabled={callingPending}
            onChange={async (event) => {
              const callingMode = event.target.value as typeof currentProject.callingMode;
              setCallingPending(true);
              setCallingError(null);
              try {
                updateProject(await updateProjectCallingMode(projectId, callingMode));
              } catch {
                setCallingError("Le mode de téléphonie n’a pas pu être enregistré.");
              } finally {
                setCallingPending(false);
              }
            }}
          >
            <option value="fake_softphone">Softphone de démonstration</option>
            <option value="browser_recording">Casque + enregistrement navigateur</option>
          </select>
        </section>
      )}
      {callingError && <div className={styles.errorBanner} role="alert"><AlertCircle size={18} />{callingError}</div>}

      {!projectId && (
        <div className={styles.selectionBanner} role="status">
          <AlertCircle size={18} />
          <span>
            <strong>Sélectionnez un projet</strong>
            <small>Choisissez le projet à configurer dans la barre latérale. La messagerie partagée est définie séparément pour chaque projet.</small>
          </span>
        </div>
      )}

      {callbackStatus === "connected" && (
        <div className={styles.successBanner} role="status">
          <CheckCircle2 size={18} />
          Le compte Google a été ajouté et attribué aux usages encore libres.
        </div>
      )}
      {callbackStatus === "error" && (
        <div className={styles.errorBanner} role="alert">
          <AlertCircle size={18} />
          La connexion Google n’a pas abouti. Vous pouvez réessayer sans perdre la configuration.
        </div>
      )}
      {actionError && (
        <div className={styles.errorBanner} role="alert">
          <AlertCircle size={18} />
          {getMailApiErrorMessage(actionError, "La configuration n’a pas pu être enregistrée.")}
        </div>
      )}

      {configuration.isLoading && (
        <div className={styles.loadingState}>
          <LoaderCircle className={styles.spinner} size={20} />
          Chargement de la messagerie partagée…
        </div>
      )}

      {configuration.isError && (
        <div className={styles.errorState} role="alert">
          <AlertCircle size={22} />
          <span>
            <strong>Configuration indisponible</strong>
            <small>{getMailApiErrorMessage(configuration.error, "Impossible de charger les comptes du projet.")}</small>
          </span>
        </div>
      )}

      {projectId && !configuration.isLoading && !configuration.isError && (
        <div className={styles.grid}>
          <section className={styles.routingPanel}>
            <div className={styles.sectionHeader}>
              <span>
                <h2>Routage des usages</h2>
                <p>Choisissez l’adresse utilisée par toute l’équipe pour chaque action.</p>
              </span>
              <span className={styles.count}>{accounts.length} adresse{accounts.length > 1 ? "s" : ""}</span>
            </div>

            <div className={styles.usageList}>
              {USAGES.map((usage) => {
                const Icon = usage.icon;
                const accountId = assignments?.[usage.value] ?? null;
                const selected = accounts.find((account) => account.id === accountId);
                return (
                  <article className={styles.usageRow} key={usage.value}>
                    <span className={styles.usageIcon}><Icon size={17} /></span>
                    <span className={styles.usageCopy}>
                      <strong>{usage.label}</strong>
                      <small>{usage.description}</small>
                    </span>
                    <label className={styles.selectWrap}>
                      <span className="sr-only">Compte pour {usage.label}</span>
                      <select
                        value={accountId ?? ""}
                        disabled={assign.isPending || unassign.isPending || accounts.length === 0}
                        onChange={(event) => {
                          const accountIdValue = event.target.value;
                          if (accountIdValue && projectId) {
                            assign.mutate({ projectId, accountId: accountIdValue, usage: usage.value });
                          }
                        }}
                      >
                        <option value="">Aucun compte partagé</option>
                        {accounts.map((account) => (
                          <option
                            value={account.id}
                            key={account.id}
                            disabled={
                              account.status === "reconnect_required" ||
                              (usage.value === "calendar" && !account.calendarConnected)
                            }
                          >
                            {account.email}{account.status === "reconnect_required" ? " · à reconnecter" : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                    {selected ? (
                      <button
                        className={styles.clearButton}
                        type="button"
                        title="Utiliser le compte personnel des commerciaux en secours"
                        disabled={unassign.isPending}
                        onClick={() => projectId && unassign.mutate({ projectId, usage: usage.value })}
                      >
                        <RotateCcw size={14} /> Retirer
                      </button>
                    ) : (
                      <span className={styles.fallback}>Compte personnel en secours</span>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          <aside className={styles.accountsPanel}>
            <div className={styles.sectionHeader}>
              <span>
                <h2>Adresses disponibles</h2>
                <p>Comptes Google autorisés par le responsable.</p>
              </span>
            </div>

            {accounts.length === 0 ? (
              <div className={styles.emptyState}>
                <span><Mail size={24} /></span>
                <h3>Ajoutez le compte commun</h3>
                <p>Connectez par exemple contact@, ventes@ ou agence@ pour commencer.</p>
                <button type="button" onClick={connectGoogle}><Plus size={15} /> Connecter Google</button>
              </div>
            ) : (
              <div className={styles.accountList}>
                {accounts.map((account) => {
                  const activeUsages = USAGES.filter(
                    (usage) => assignments?.[usage.value] === account.id,
                  );
                  return (
                    <article className={styles.accountCard} key={account.id}>
                      <div className={styles.accountTop}>
                        <span className={styles.mailIcon}><Mail size={18} /></span>
                        <span>
                          <strong>{account.email}</strong>
                          <small>Vérifié : {formatDate(account.lastVerifiedAt ?? account.connectedAt)}</small>
                        </span>
                        <span className={account.connected ? styles.connected : styles.reconnect}>
                          {account.connected ? <Check size={12} /> : <AlertCircle size={12} />}
                          {account.connected ? "Prêt" : "À reconnecter"}
                        </span>
                      </div>
                      <div className={styles.accountUsages}>
                        {activeUsages.length > 0 ? activeUsages.map((usage) => (
                          <span key={usage.value}>{usage.label}</span>
                        )) : <small>Pas encore utilisé sur ce projet</small>}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <div className={styles.fallbackNote}>
              <ShieldCheck size={18} />
              <span>
                <strong>Continuité de service</strong>
                <small>Si le compte partagé est absent ou indisponible, le compte personnel affecté au commercial prend le relais.</small>
              </span>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
