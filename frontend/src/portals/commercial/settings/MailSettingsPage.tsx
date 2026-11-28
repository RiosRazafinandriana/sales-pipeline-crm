import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  Link2,
  LockKeyhole,
  LoaderCircle,
  Mail,
  Plus,
  RefreshCw,
  Repeat2,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useProject } from "@/app/providers/useProject";
import {
  useAssignMailAccountUsage,
  useDisconnectMailAccount,
  useGoogleAuthorization,
  useMailAccounts,
  useUnassignMailAccountUsage,
} from "@/features/mail-account/api/mailAccount.queries";
import {
  getMailApiErrorMessage,
  type MailAccountUsage,
} from "@/features/mail-account/api/mailAccount.api";
import { SettingsTabs } from "./SettingsTabs";
import styles from "./MailSettingsPage.module.css";

const USAGES: Array<{
  value: MailAccountUsage;
  label: string;
  description: string;
  icon: typeof Mail;
}> = [
  {
    value: "general",
    label: "Messages généraux",
    description: "E-mails rédigés manuellement",
    icon: Send,
  },
  {
    value: "quotes",
    label: "Envoi des devis",
    description: "Propositions et liens de consultation",
    icon: FileText,
  },
  {
    value: "follow_ups",
    label: "Relances",
    description: "Relances commerciales validées",
    icon: Repeat2,
  },
  {
    value: "calendar",
    label: "Google Calendar",
    description: "Rendez-vous et liens Google Meet",
    icon: CalendarDays,
  },
];

function formatConnectionDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date inconnue";
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function MailSettingsPage() {
  const { currentProject } = useProject();
  const [searchParams] = useSearchParams();
  const [confirmDisconnectId, setConfirmDisconnectId] = useState<string | null>(null);
  const accountsQuery = useMailAccounts();
  const effectiveAccountsQuery = useMailAccounts(currentProject?.id);
  const authorization = useGoogleAuthorization();
  const disconnect = useDisconnectMailAccount();
  const assignUsage = useAssignMailAccountUsage();
  const unassignUsage = useUnassignMailAccountUsage();
  const callbackStatus = searchParams.get("status");
  const configuration = accountsQuery.data;
  const accounts = configuration?.accounts ?? [];
  const effectiveConfiguration = effectiveAccountsQuery.data;
  const sharedAccounts = (effectiveConfiguration?.accounts ?? []).filter(
    (account) => account.scope === "project",
  );
  const sharedAssignments = effectiveConfiguration?.projectAssignments;
  const generalAccount = effectiveConfiguration?.accounts.find(
    (account) => effectiveConfiguration.assignments.general === account.id,
  );

  const connectGoogle = async () => {
    try {
      const authorizationUrl = await authorization.mutateAsync();
      window.location.assign(authorizationUrl);
    } catch {
      // L'erreur de mutation est affichée dans la page.
    }
  };

  const disconnectGoogle = async (accountId: string) => {
    try {
      await disconnect.mutateAsync(accountId);
      setConfirmDisconnectId(null);
    } catch {
      // L'erreur de mutation est affichée dans la page.
    }
  };

  const actionError = authorization.error ?? disconnect.error ?? assignUsage.error ?? unassignUsage.error;

  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>Paramètres</span>
          <h1>Comptes e-mail</h1>
          <p>Connectez plusieurs adresses et choisissez précisément le rôle de chacune.</p>
        </div>
        <div className={styles.headerActions}>
          {generalAccount?.connected && (
            <Link className={styles.composeLink} to="/commercial/mail/new">
              <Mail size={16} aria-hidden="true" /> Nouveau message
            </Link>
          )}
          <button className={styles.connectButton} type="button" disabled={authorization.isPending} onClick={connectGoogle}>
            {authorization.isPending ? <LoaderCircle className={styles.spinner} size={16} /> : <Plus size={16} />}
            Ajouter un compte Google
            <ExternalLink size={13} aria-hidden="true" />
          </button>
        </div>
      </header>

      <SettingsTabs />

      {callbackStatus === "connected" && (
        <div className={styles.successBanner} role="status">
          <CheckCircle2 size={18} />
          <span>Le compte Google a été ajouté. Les usages encore libres lui ont été attribués automatiquement.</span>
        </div>
      )}
      {callbackStatus === "error" && (
        <div className={styles.errorBanner} role="alert">
          <AlertCircle size={18} />
          <span>La connexion Google n’a pas abouti. Réessayez.</span>
        </div>
      )}
      {actionError && (
        <div className={styles.errorBanner} role="alert">
          <AlertCircle size={18} />
          <span>{getMailApiErrorMessage(actionError, "L’action n’a pas pu être effectuée.")}</span>
        </div>
      )}

      <section className={styles.sharedSection} aria-labelledby="shared-mail-title">
        <div className={styles.sharedHeading}>
          <span className={styles.sharedIcon}><ShieldCheck size={20} /></span>
          <div>
            <span className={styles.eyebrow}>Projet actif</span>
            <h2 id="shared-mail-title">Comptes partagés · {currentProject?.name ?? "Projet"}</h2>
            <p>Ces adresses sont définies par le responsable et utilisées automatiquement par les commerciaux du projet.</p>
          </div>
          <span className={styles.readOnlyBadge}><LockKeyhole size={12} /> Lecture seule</span>
        </div>

        {effectiveAccountsQuery.isLoading && (
          <div className={styles.sharedLoading}><LoaderCircle className={styles.spinner} size={18} /> Chargement des comptes partagés…</div>
        )}
        {effectiveAccountsQuery.isError && (
          <div className={styles.sharedError} role="alert"><AlertCircle size={17} /> Impossible de charger la configuration partagée du projet.</div>
        )}
        {!effectiveAccountsQuery.isLoading && !effectiveAccountsQuery.isError && sharedAccounts.length === 0 && (
          <div className={styles.noSharedAccount}>
            <Mail size={18} />
            <span><strong>Aucun compte partagé configuré</strong><small>Vos comptes personnels restent utilisés pour ce projet.</small></span>
          </div>
        )}
        {sharedAccounts.length > 0 && (
          <div className={styles.sharedAccountList}>
            {sharedAccounts.map((account) => {
              const assignedUsages = USAGES.filter(
                (usage) => sharedAssignments?.[usage.value] === account.id,
              );
              return (
                <article className={styles.sharedAccountCard} key={account.id}>
                  <span className={styles.providerIcon}><Mail size={19} /></span>
                  <span className={styles.sharedIdentity}>
                    <strong>{account.email}</strong>
                    <small>{account.provider === "GMAIL" ? "Google Gmail" : "Microsoft Outlook"}</small>
                  </span>
                  <div className={styles.sharedUsageList} aria-label={`Usages partagés de ${account.email}`}>
                    {assignedUsages.map((usage) => {
                      const Icon = usage.icon;
                      return <span key={usage.value}><Icon size={12} /> {usage.label}</span>;
                    })}
                  </div>
                  <span className={`${styles.status} ${account.connected ? styles.statusConnected : styles.statusReconnect}`}>
                    {account.connected ? "Actif" : "À reconnecter par le responsable"}
                  </span>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className={styles.settingsGrid}>
        <section className={styles.accountSection}>
          <div className={styles.sectionHeading}>
            <div>
              <h2>Mes adresses personnelles</h2>
              <p>Elles servent de solution de secours lorsqu’aucun compte partagé actif ne couvre un usage.</p>
            </div>
            <span className={styles.accountCount}>{accounts.length} compte{accounts.length > 1 ? "s" : ""}</span>
          </div>

          {accountsQuery.isLoading && (
            <div className={styles.loadingState}><LoaderCircle className={styles.spinner} size={20} /> Vérification des comptes…</div>
          )}
          {accountsQuery.isError && (
            <div className={styles.accountError} role="alert">
              <AlertCircle size={20} />
              <div><strong>Comptes indisponibles</strong><span>{getMailApiErrorMessage(accountsQuery.error, "Impossible de récupérer les comptes e-mail.")}</span></div>
            </div>
          )}
          {!accountsQuery.isLoading && !accountsQuery.isError && accounts.length === 0 && (
            <div className={styles.emptyState}>
              <span><Mail size={24} /></span>
              <h3>Aucune adresse connectée</h3>
              <p>Ajoutez votre première adresse Google, puis choisissez à quoi elle doit servir.</p>
              <button type="button" onClick={connectGoogle}><Link2 size={15} /> Connecter Google</button>
            </div>
          )}

          <div className={styles.accountList}>
            {accounts.map((account) => {
              const reconnectRequired = account.status === "reconnect_required";
              return (
                <article className={styles.providerCard} key={account.id}>
                  <div className={styles.providerTopline}>
                    <span className={styles.providerIcon}><Mail size={20} /></span>
                    <div className={styles.providerIdentity}>
                      <span className={styles.providerName}>
                        {account.provider === "GMAIL" ? "Google Gmail" : "Microsoft Outlook"}
                      </span>
                      <strong>{account.email}</strong>
                      <small>{reconnectRequired ? "Google demande une nouvelle autorisation" : `Vérifié le ${formatConnectionDate(account.lastVerifiedAt ?? account.connectedAt)}`}</small>
                    </div>
                    <span className={`${styles.status} ${reconnectRequired ? styles.statusReconnect : styles.statusConnected}`}>
                      {reconnectRequired ? "À reconnecter" : "Connecté"}
                    </span>
                    <div className={styles.providerActions}>
                      {reconnectRequired && (
                        <button className={styles.reconnectButton} type="button" onClick={connectGoogle}><RefreshCw size={14} /> Reconnecter</button>
                      )}
                      {confirmDisconnectId === account.id ? (
                        <>
                          <button className={styles.cancelButton} type="button" onClick={() => setConfirmDisconnectId(null)}>Annuler</button>
                          <button className={styles.dangerButton} type="button" disabled={disconnect.isPending} onClick={() => disconnectGoogle(account.id)}>
                            {disconnect.isPending ? <LoaderCircle className={styles.spinner} size={14} /> : <Trash2 size={14} />} Confirmer
                          </button>
                        </>
                      ) : (
                        <button className={styles.disconnectButton} type="button" onClick={() => setConfirmDisconnectId(account.id)} aria-label={`Déconnecter ${account.email}`}><Trash2 size={15} /></button>
                      )}
                    </div>
                  </div>

                  {account.verificationError && (
                    <div className={styles.inlineWarning}><AlertCircle size={14} /> {account.verificationError}</div>
                  )}

                  <div className={styles.usageGrid} aria-label={`Utilisations de ${account.email}`}>
                    {USAGES.map((usage) => {
                      const Icon = usage.icon;
                      const active = configuration?.assignments[usage.value] === account.id;
                      const calendarUnavailable = usage.value === "calendar" && !account.calendarConnected;
                      return (
                        <button
                          type="button"
                          className={styles.usageButton}
                          data-active={active}
                          aria-pressed={active}
                          title={active ? `Désactiver ${usage.label}` : `Utiliser ce compte pour ${usage.label}`}
                          disabled={reconnectRequired || calendarUnavailable || assignUsage.isPending || unassignUsage.isPending}
                          key={usage.value}
                          onClick={() => {
                            if (active) {
                              unassignUsage.mutate(usage.value);
                            } else {
                              assignUsage.mutate({ accountId: account.id, usage: usage.value });
                            }
                          }}
                        >
                          <span><Icon size={15} /></span>
                          <span><strong>{usage.label}</strong><small>{calendarUnavailable ? "Autorisation Calendar absente" : usage.description}</small></span>
                          {active && <Check size={15} className={styles.usageCheck} />}
                        </button>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <aside className={styles.sideColumn}>
          <section className={styles.usageSummary}>
            <span className={styles.eyebrow}>Répartition actuelle</span>
            <h2>Qui fait quoi ?</h2>
            <div>
              {USAGES.map((usage) => {
                const Icon = usage.icon;
                const account = accounts.find((item) => configuration?.assignments[usage.value] === item.id);
                return (
                  <article key={usage.value} data-configured={Boolean(account)}>
                    <Icon size={15} />
                    <span><strong>{usage.label}</strong><small>{account?.email ?? "Aucune adresse attribuée"}</small></span>
                  </article>
                );
              })}
            </div>
          </section>
          <section className={styles.securitySection}>
            <ShieldCheck size={22} />
            <h2>Accès limité</h2>
            <p>Monetiq Flow demande uniquement l’envoi d’e-mails et la gestion des événements Calendar.</p>
            <span>Lecture de la boîte Gmail non autorisée</span>
          </section>
        </aside>
      </div>
    </section>
  );
}
