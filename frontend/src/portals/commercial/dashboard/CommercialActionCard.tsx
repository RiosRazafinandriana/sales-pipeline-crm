import { ArrowUpRight, GripVertical } from "lucide-react";
import type {
  CommercialAction,
  CommercialLead,
  LeadBadge,
} from "./commercialDashboard.types";
import { buildSystemBadges } from "./commercialBadgeEngine";
import {
  getCompactActionContext,
  getCompactActionStatusLabel,
} from "./commercialActionPresentation";

interface CommercialActionCardProps {
  action: CommercialAction;
  lead: CommercialLead;
  onOpen: (leadId: string) => void;
  onPrimaryAction: (action: CommercialAction) => void;
}

function CardBadge({ badge }: { badge: LeadBadge }) {
  return (
    <div
      className="flex items-center rounded-[6px] px-2 py-0.5 text-xs font-semibold"
      style={{
        // Utilise la couleur du badge avec une opacité pour le fond
        backgroundColor: `${badge.color}20`,
        // La couleur du texte est la couleur pleine du badge
        color: badge.color,
      }}
    >
      {badge.label}
    </div>
  );
}

export function CommercialActionCard({
  action,
  lead,
  onOpen,
  onPrimaryAction,
}: CommercialActionCardProps) {
  // On génère les badges système pour ce lead
  const badges = buildSystemBadges(lead);

  // On ne garde que les badges les plus importants pour l'affichage compact
  const importantBadges = badges.filter(
    (b) =>
      b.id.includes("priority") ||
      b.id.includes("overdue") ||
      b.id.includes("response") ||
      b.id.includes("nrp") ||
      b.id.includes("reminder") ||
      b.id.includes("voicemail"),
  );

  const displayBadges = importantBadges.length > 0 ? importantBadges : badges;

  return (
    <div
      className="group relative flex cursor-pointer flex-col gap-3 rounded-lg border border-solid border-[#202823] bg-[#0D1210] p-4 text-sm text-[#F5F7F5] shadow-sm transition-all hover:border-[#303a33] hover:bg-[#121815]"
      onClick={() => onOpen(lead.id)}
    >
      {/* Drag handle pour le kanban */}
      <div className="absolute right-2 top-2 cursor-grab text-[#4F5852] opacity-0 transition-opacity group-hover:opacity-100">
        <GripVertical size={18} />
      </div>

      {/* Ligne 1: Statut et Échéance */}
      <header className="flex items-center justify-between">
        <span
          className="text-xs font-bold uppercase tracking-wider"
          style={{ color: `var(--status-${action.tone}, #A9B1AC)` }}
        >
          {getCompactActionStatusLabel(action)}
        </span>
        <span className="text-xs text-[#727C76]">{action.deadlineLabel}</span>
      </header>

      {/* Ligne 2: Nom du lead et Score */}
      <div className="flex items-start justify-between">
        <h3 className="pr-2 text-base font-semibold leading-tight text-[#F5F7F5]">
          {lead.company}
        </h3>
        <span className="rounded-full bg-[#121815] px-2.5 py-0.5 text-sm font-medium text-[#A9B1AC]">
          {lead.score}
        </span>
      </div>

      {/* Ligne 3: Contexte (raison de l'action) */}
      <p className="text-sm text-[#A9B1AC]">
        {getCompactActionContext(action, lead)}
      </p>

      {/* Ligne 4: Badges importants */}
      {displayBadges.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {displayBadges.slice(0, 2).map((badge) => (
            <CardBadge key={badge.id} badge={badge} />
          ))}
          {displayBadges.length > 2 && (
            <div className="text-xs text-[#727C76]">
              +{displayBadges.length - 2}
            </div>
          )}
        </div>
      )}

      {/* Ligne 5: Action principale et bouton d'ouverture */}
      <footer className="mt-2 flex items-center justify-between">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation(); // Empêche l'ouverture de la modale
            onPrimaryAction(action);
          }}
          className="h-9 rounded-md bg-[#1B8F76] px-3.5 text-sm font-semibold text-[#071008] transition-colors hover:bg-[#24A98D]"
        >
          {action.primaryLabel}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpen(lead.id);
          }}
          className="flex h-9 w-9 items-center justify-center rounded-md text-[#A9B1AC] transition-colors hover:bg-[#171E1A] hover:text-white"
          aria-label="Ouvrir la fiche du lead"
        >
          <ArrowUpRight size={18} />
        </button>
      </footer>
    </div>
  );
}

/*
Note sur les couleurs de statut :
Pour que `var(--status-${action.tone})` fonctionne, assurez-vous que vos
variables CSS sont bien définies dans un fichier global, par exemple :

:root {
  --status-danger: #F05D68;
  --status-warning: #E8AD24;
  --status-info: #4EA1FF;
  --status-success: #1B8F76;
  --status-neutral: #7C8580;
}
*/
