import { Circle, Flame, Minus, Snowflake } from "lucide-react";
import styles from "./LeadsTable.module.css";

type SourceTone = "facebook" | "instagram" | "google";

export interface Lead {
  name: string;
  email: string;
  amount: string;
  score: number;
  status: string;
  qualification: string;
  statusTone: string;
  source: string;
  sourceTone: SourceTone;
  lastActivity: string;
  avatar: string;
}

interface LeadsRowProps {
  lead: Lead;
}

function getStatusClass(status: string): string {
  switch (status.toLowerCase()) {
    case "devis envoyé":
    case "devis envoye":
      return styles.statusDevisEnvoye;
    case "devis signé":
    case "devis signe":
      return styles.statusDevisSigne;
    case "nouveau lead":
    default:
      return styles.statusNouveauLead;
  }
}

function getStatusDot(status: string): string {
  switch (status.toLowerCase()) {
    case "devis envoyé":
    case "devis envoye":
      return styles.dotBlue;
    case "devis signé":
    case "devis signe":
      return styles.dotGreen;
    default:
      return styles.dotAmber;
  }
}

function normalizeScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.min(100, Math.max(0, Math.round(score)));
}

function getScoreLabel(score: number): string {
  if (score >= 70) return styles.scoreLabelHigh;
  if (score >= 40) return styles.scoreLabelMedium;
  return styles.scoreLabelLow;
}

function getQualifClass(q: string): string {
  switch (q?.toLowerCase()) {
    case "chaud":
      return styles.qualifChaud;
    case "tiede":
    case "tiède":
      return styles.qualifTiede;
    case "froid":
      return styles.qualifFroid;
    default:
      return styles.qualifDefault;
  }
}

function renderQualifIcon(q: string) {
  switch (q?.toLowerCase()) {
    case "chaud":
      return <Flame size={12} strokeWidth={2.2} aria-hidden="true" />;
    case "tiede":
    case "tiède":
      return <Minus size={12} strokeWidth={2.2} aria-hidden="true" />;
    case "froid":
      return <Snowflake size={12} strokeWidth={2.2} aria-hidden="true" />;
    default:
      return <Circle size={12} strokeWidth={2.2} aria-hidden="true" />;
  }
}

export default function LeadsRow({ lead }: LeadsRowProps) {
  const score = normalizeScore(lead.score);

  return (
    <tr className={styles.row}>
      {/* Client */}
      <td>
        <div className={styles.clientCell}>
          <span className={styles.avatar}>{lead.avatar}</span>
          <span className={styles.clientInfo}>
            <strong>{lead.name}</strong>
            <small>{lead.email}</small>
          </span>
        </div>
      </td>

      <td className={styles.amount}>{lead.amount}</td>

      <td>
        <span
          className={`${styles.statusBadge} ${getStatusClass(lead.status)}`}
        >
          <span
            className={`${styles.statusDot} ${getStatusDot(lead.status)}`}
          />
          {lead.status}
        </span>
      </td>

      <td>
        <div className={`${styles.scoreWrap} ${getScoreLabel(score)}`}>
          <div
            className={styles.scoreTrack}
            role="progressbar"
            aria-label={`Score de ${score} sur 100`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={score}
          >
            <span
              className={styles.scoreFill}
              style={{ width: `${score}%` }}
            />
          </div>
          <span className={styles.scoreNum}>
            <strong>{score}</strong>
            <small>/100</small>
          </span>
        </div>
      </td>

      <td>
        <span
          className={`${styles.qualifBadge} ${getQualifClass(lead.qualification)}`}
        >
          <span className={styles.qualifIcon}>
            {renderQualifIcon(lead.qualification)}
          </span>
          {lead.qualification}
        </span>
      </td>

      <td>
        <span className={styles.source}>
          <span className={`${styles.sourceIcon} ${styles[lead.sourceTone]}`}>
            {lead.source.charAt(0)}
          </span>
          {lead.source}
        </span>
      </td>

      <td className={styles.activity}>{lead.lastActivity}</td>
    </tr>
  );
}
