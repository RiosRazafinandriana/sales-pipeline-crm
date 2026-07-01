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

// ── Score 1-5 ────────────────────────────────────────────────────────────────
function renderScore(score: number) {
  return Array.from({ length: 5 }, (_, i) => (
    <span
      key={i}
      className={`${styles.scoreDot} ${i < score ? styles.scoreDotFilled : styles.scoreDotEmpty}`}
    />
  ));
}

function getScoreLabel(score: number): string {
  if (score >= 5) return styles.scoreLabelHigh;
  if (score >= 3) return styles.scoreLabelMedium;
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

function getQualifIcon(q: string): string {
  switch (q?.toLowerCase()) {
    case "chaud":
      return "🔥";
    case "tiede":
    case "tiède":
      return "〜";
    case "froid":
      return "❄";
    default:
      return "•";
  }
}

export default function LeadsRow({ lead }: LeadsRowProps) {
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

      <td className={styles.amount}>
        {lead.amount} {lead.amount !== "-" ? "€" : ""}
      </td>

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
        <div className={`${styles.scoreWrap} ${getScoreLabel(lead.score)}`}>
          <div className={styles.scoreDots}>{renderScore(lead.score)}</div>
          <span className={styles.scoreNum}>{lead.score}/5</span>
        </div>
      </td>

      <td>
        <span
          className={`${styles.qualifBadge} ${getQualifClass(lead.qualification)}`}
        >
          <span className={styles.qualifIcon}>
            {getQualifIcon(lead.qualification)}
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
