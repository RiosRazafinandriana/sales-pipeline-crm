import {
  Activity,
  ArrowRight,
  CalendarDays,
  Clock3,
  Filter,
  RotateCcw,
  Search,
  UsersRound,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { KanbanColumn } from "./components/KanbanColumn";
import { MetricCard } from "./components/MetricCard";
import {
  KANBAN_STAGES,
  MOCK_COMMERCIAL_LEADS,
} from "./commercialDashboard.mock";
import type {
  CommercialLead,
  LeadStage,
} from "./commercialDashboard.types";
import styles from "./CommercialDashboardPage.module.css";

const ALL_FILTERS = "all";

type LeadAction = {
  label: string;
  targetStage: LeadStage;
  nextAction: string;
};

const LEAD_ACTIONS: Record<LeadStage, LeadAction[]> = {
  "to-contact": [
    {
      label: "Contact établi",
      targetStage: "quote-preparation",
      nextAction: "Préparer la proposition",
    },
    {
      label: "Attendre une réponse",
      targetStage: "waiting",
      nextAction: "En attente de retour",
    },
  ],
  "quote-preparation": [
    {
      label: "Devis préparé",
      targetStage: "quote-to-send",
      nextAction: "Envoyer le devis",
    },
    {
      label: "Client a répondu",
      targetStage: "replied",
      nextAction: "Traiter la réponse",
    },
  ],
  "quote-to-send": [
    {
      label: "Devis envoyé",
      targetStage: "waiting",
      nextAction: "En attente de retour",
    },
    {
      label: "Planifier une relance",
      targetStage: "follow-up",
      nextAction: "Relancer le devis",
    },
  ],
  "follow-up": [
    {
      label: "Relance effectuée",
      targetStage: "waiting",
      nextAction: "En attente de retour",
    },
    {
      label: "Client a répondu",
      targetStage: "replied",
      nextAction: "Traiter la réponse",
    },
  ],
  replied: [
    {
      label: "Préparer un devis",
      targetStage: "quote-preparation",
      nextAction: "Préparer la proposition",
    },
    {
      label: "Attendre une confirmation",
      targetStage: "waiting",
      nextAction: "En attente de confirmation",
    },
  ],
  waiting: [
    {
      label: "Client a répondu",
      targetStage: "replied",
      nextAction: "Traiter la réponse",
    },
    {
      label: "Relancer le client",
      targetStage: "follow-up",
      nextAction: "Relance téléphonique",
    },
  ],
};

const STAGE_LABELS = Object.fromEntries(
  KANBAN_STAGES.map((stage) => [stage.id, stage.label]),
) as Record<LeadStage, string>;

export default function CommercialDashboardPage() {
  const [leads, setLeads] = useState(MOCK_COMMERCIAL_LEADS);
  const [search, setSearch] = useState("");
  const [source, setSource] = useState(ALL_FILTERS);
  const [priority, setPriority] = useState(ALL_FILTERS);
  const [owner, setOwner] = useState(ALL_FILTERS);
  const [filtersVisible, setFiltersVisible] = useState(true);
  const [selectedLead, setSelectedLead] = useState<CommercialLead | null>(null);

  const sources = useMemo(
    () => [...new Set(leads.map((lead) => lead.source))].sort(),
    [leads],
  );
  const owners = useMemo(
    () => [...new Set(leads.map((lead) => lead.owner))].sort(),
    [leads],
  );

  const filteredLeads = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("fr");

    return leads.filter((lead) => {
      const matchesSearch =
        !normalizedSearch ||
        [lead.company, lead.country, lead.source, lead.action].some((value) =>
          value.toLocaleLowerCase("fr").includes(normalizedSearch),
        );

      return (
        matchesSearch &&
        (source === ALL_FILTERS || lead.source === source) &&
        (priority === ALL_FILTERS || lead.priority === priority) &&
        (owner === ALL_FILTERS || lead.owner === owner)
      );
    });
  }, [leads, owner, priority, search, source]);

  const activeFilters = [source, priority, owner].filter(
    (value) => value !== ALL_FILTERS,
  ).length;

  const resetFilters = () => {
    setSearch("");
    setSource(ALL_FILTERS);
    setPriority(ALL_FILTERS);
    setOwner(ALL_FILTERS);
  };

  const performAction = (leadId: string, action: LeadAction) => {
    setLeads((currentLeads) =>
      currentLeads.map((lead) =>
        lead.id === leadId
          ? {
              ...lead,
              stage: action.targetStage,
              action: action.nextAction,
              responseLabel:
                action.targetStage === "replied"
                  ? "Réponse reçue à l'instant"
                  : undefined,
            }
          : lead,
      ),
    );
    setSelectedLead(null);
  };

  return (
    <section className={styles.page}>
      <div className={styles.metricsGrid}>
        <MetricCard
          label="À traiter"
          value={48}
          caption="Leads à prendre en charge"
          icon={UsersRound}
          tone="blue"
        />
        <MetricCard
          label="En retard"
          value={12}
          caption="Actions dépassées"
          icon={Clock3}
          tone="amber"
        />
        <MetricCard
          label="Aujourd'hui"
          value={25}
          caption="Actions prévues aujourd'hui"
          icon={CalendarDays}
          tone="cyan"
        />
        <MetricCard
          label="Sans activité"
          value={31}
          caption="Leads sans activité récente"
          icon={Activity}
          tone="teal"
        />
      </div>

      <section className={styles.toolbar} aria-label="Filtres des leads">
        <label className={styles.searchBox}>
          <Search size={17} aria-hidden="true" />
          <span className={styles.srOnly}>Rechercher un lead</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher un lead..."
          />
        </label>

        <button
          type="button"
          className={`${styles.toolbarButton} ${
            activeFilters > 0 ? styles.toolbarButtonActive : ""
          }`}
          onClick={() => setFiltersVisible((value) => !value)}
          aria-expanded={filtersVisible}
        >
          <Filter size={16} />
          Filtres
          {activeFilters > 0 && (
            <span className={styles.filterCount}>{activeFilters}</span>
          )}
        </button>

        {filtersVisible && (
          <div className={styles.filterOptions}>
            <label>
              <span>Commercial</span>
              <select value={owner} onChange={(event) => setOwner(event.target.value)}>
                <option value={ALL_FILTERS}>Tous</option>
                {owners.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Source</span>
              <select
                value={source}
                onChange={(event) => setSource(event.target.value)}
              >
                <option value={ALL_FILTERS}>Toutes</option>
                {sources.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Priorité</span>
              <select
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
              >
                <option value={ALL_FILTERS}>Toutes</option>
                <option value="Haute">Haute</option>
                <option value="Moyenne">Moyenne</option>
                <option value="Basse">Basse</option>
              </select>
            </label>
          </div>
        )}

        <button
          type="button"
          className={styles.resetButton}
          onClick={resetFilters}
          disabled={!search && activeFilters === 0}
        >
          <RotateCcw size={15} />
          Réinitialiser
        </button>
      </section>

      <div className={styles.boardMeta} aria-live="polite">
        <span>{filteredLeads.length} opportunités affichées</span>
        <span className={styles.dragHint}>
          Ouvrez une carte pour effectuer une action
        </span>
      </div>

      <div className={styles.boardScroll}>
        <div className={styles.kanbanBoard}>
          {KANBAN_STAGES.map((stage) => (
            <KanbanColumn
              key={stage.id}
              stage={stage}
              leads={filteredLeads.filter((lead) => lead.stage === stage.id)}
              onOpenLead={setSelectedLead}
            />
          ))}
        </div>
      </div>

      {selectedLead && (
        <>
          <button
            className={styles.drawerBackdrop}
            type="button"
            aria-label="Fermer la fiche lead"
            onClick={() => setSelectedLead(null)}
          />
          <aside className={styles.leadDrawer} aria-label="Détail du lead">
            <div className={styles.drawerHeader}>
              <div>
                <span>Fiche opportunité</span>
                <h2>{selectedLead.company}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLead(null)}
                aria-label="Fermer"
              >
                <X size={18} />
              </button>
            </div>
            <div className={styles.drawerScore}>
              <span>Score commercial</span>
              <strong>{selectedLead.score}/100</strong>
              <div>
                <span style={{ width: `${selectedLead.score}%` }} />
              </div>
            </div>
            <dl className={styles.drawerDetails}>
              <div>
                <dt>Pays</dt>
                <dd>{selectedLead.country}</dd>
              </div>
              <div>
                <dt>Source</dt>
                <dd>{selectedLead.source}</dd>
              </div>
              <div>
                <dt>Priorité</dt>
                <dd>{selectedLead.priority}</dd>
              </div>
              <div>
                <dt>Commercial</dt>
                <dd>{selectedLead.owner}</dd>
              </div>
              <div>
                <dt>Prochaine action</dt>
                <dd>{selectedLead.action}</dd>
              </div>
            </dl>
            <section
              className={styles.drawerActions}
              aria-labelledby="lead-actions-title"
            >
              <div className={styles.drawerActionsHeading}>
                <h3 id="lead-actions-title">Actions disponibles</h3>
                <p>L’action choisie déplacera la carte automatiquement.</p>
              </div>
              {LEAD_ACTIONS[selectedLead.stage].map((action) => (
                <button
                  key={`${action.label}-${action.targetStage}`}
                  type="button"
                  onClick={() => performAction(selectedLead.id, action)}
                >
                  <span>
                    <strong>{action.label}</strong>
                    <small>Vers « {STAGE_LABELS[action.targetStage]} »</small>
                  </span>
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              ))}
            </section>
          </aside>
        </>
      )}
    </section>
  );
}
