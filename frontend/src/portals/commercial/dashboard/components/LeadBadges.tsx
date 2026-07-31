import { Check, Plus, Sparkles, Tag, X } from "lucide-react";
import { useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { CUSTOM_BADGE_COLORS } from "../commercialBadgeEngine";
import type { LeadBadge } from "../commercialDashboard.types";
import styles from "../CommercialActionsPage.module.css";

type BadgeStyle = CSSProperties & { "--badge-color": string };

export function LeadBadgePill({
  badge,
  removable,
  onRemove,
}: {
  badge: LeadBadge;
  removable?: boolean;
  onRemove?: () => void;
}) {
  const content = (
    <>
      {badge.source === "system" && <Sparkles size={10} />}
      <span>{badge.label}</span>
      {removable && <X size={10} />}
    </>
  );

  if (removable && onRemove) {
    return (
      <button
        type="button"
        className={styles.leadBadge}
        style={{ "--badge-color": badge.color } as BadgeStyle}
        title={`Retirer le badge ${badge.label}`}
        onClick={onRemove}
      >
        {content}
      </button>
    );
  }

  return (
    <span
      className={styles.leadBadge}
      style={{ "--badge-color": badge.color } as BadgeStyle}
      title={badge.description ?? badge.label}
    >
      {content}
    </span>
  );
}

export function LeadBadgeStrip({
  badges,
  limit = 3,
}: {
  badges: LeadBadge[];
  limit?: number;
}) {
  if (badges.length === 0) return null;

  return (
    <div className={styles.leadBadgeStrip} aria-label="Badges du lead">
      {badges.slice(0, limit).map((badge) => (
        <LeadBadgePill key={badge.id} badge={badge} />
      ))}
      {badges.length > limit && (
        <span className={styles.badgeOverflow}>+{badges.length - limit}</span>
      )}
    </div>
  );
}

type BadgePickerProps = {
  systemBadges: LeadBadge[];
  customBadges: LeadBadge[];
  assignedBadgeIds: string[];
  onToggleBadge: (badgeId: string) => void;
  onCreateBadge: (label: string, color: string) => void;
};

export function BadgePicker({
  systemBadges,
  customBadges,
  assignedBadgeIds,
  onToggleBadge,
  onCreateBadge,
}: BadgePickerProps) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [label, setLabel] = useState("");
  const [color, setColor] = useState(CUSTOM_BADGE_COLORS[0]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextLabel = label.trim();
    if (!nextLabel) return;
    onCreateBadge(nextLabel, color);
    setLabel("");
    setCreating(false);
  };

  return (
    <div className={styles.badgePickerWrap}>
      <button
        type="button"
        className={styles.addBadgeButton}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Plus size={13} />
        Ajouter un badge
      </button>

      {open && (
        <div className={styles.badgePicker}>
          <header>
            <div>
              <strong>Badges de la carte</strong>
              <span>Automatiques et personnalisés</span>
            </div>
            <button
              type="button"
              aria-label="Fermer"
              onClick={() => setOpen(false)}
            >
              <X size={14} />
            </button>
          </header>

          {systemBadges.length > 0 && (
            <section>
              <h4>Badges système</h4>
              <div className={styles.badgePickerList}>
                {systemBadges.map((badge) => (
                  <div key={badge.id} className={styles.systemBadgeRow}>
                    <LeadBadgePill badge={badge} />
                    <span>Automatique</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <h4>Badges personnalisés</h4>
            {customBadges.length > 0 ? (
              <div className={styles.badgePickerList}>
                {customBadges.map((badge) => {
                  const selected = assignedBadgeIds.includes(badge.id);
                  return (
                    <button
                      key={badge.id}
                      type="button"
                      className={styles.customBadgeRow}
                      data-selected={selected}
                      onClick={() => onToggleBadge(badge.id)}
                    >
                      <LeadBadgePill badge={badge} />
                      {selected && <Check size={14} />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className={styles.noCustomBadge}>
                Aucun badge personnalisé pour le moment.
              </p>
            )}
          </section>

          {creating ? (
            <form className={styles.badgeCreateForm} onSubmit={submit}>
              <label>
                Nom du badge
                <input
                  autoFocus
                  value={label}
                  onChange={(event) => setLabel(event.target.value)}
                  placeholder="Ex. Décideur identifié"
                  maxLength={32}
                />
              </label>
              <div>
                <span>Couleur</span>
                <div className={styles.badgeColorGrid}>
                  {CUSTOM_BADGE_COLORS.map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-label={`Couleur ${value}`}
                      aria-pressed={color === value}
                      style={{ background: value }}
                      onClick={() => setColor(value)}
                    >
                      {color === value && <Check size={12} />}
                    </button>
                  ))}
                </div>
              </div>
              <footer>
                <button type="button" onClick={() => setCreating(false)}>
                  Annuler
                </button>
                <button type="submit">Créer et ajouter</button>
              </footer>
            </form>
          ) : (
            <button
              type="button"
              className={styles.createBadgeButton}
              onClick={() => setCreating(true)}
            >
              <Tag size={13} />
              Créer un badge personnalisé
            </button>
          )}
        </div>
      )}
    </div>
  );
}
