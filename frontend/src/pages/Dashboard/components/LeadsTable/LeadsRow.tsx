import styles from "./LeadsTable.module.css";

type StatusTone = "warning" | "blue" | "purple" | "danger";
type SourceTone = "facebook" | "instagram" | "google";

export interface Lead {
  name: string;
  email: string;
  amount: string;
  score: number;
  status : string;
  qualification: string;
  statusTone: StatusTone;
  source: string;
  sourceTone: SourceTone;
  lastActivity: string;
  avatar: string;
}

interface LeadsRowProps {
  lead: Lead;
}

function getScoreTone(score: number) {
  if (score == 5) return styles.scoreHigh;
  if (score < 3) return styles.scoreLow;
  return styles.scoreMedium;
}

export default function LeadsRow({ lead }: LeadsRowProps) {
  return (
    <tr className={styles.row}>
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
        <span className={`${styles.status} ${styles[lead.statusTone]}`}>
          {lead.status}
        </span>
      </td>
      <td>
        <span className={`${styles.score} ${getScoreTone(lead.score)}`}>
          {lead.score}
        </span>
      </td>
      <td>
        <span className={`${styles.status} ${styles[lead.statusTone]}`}>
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
