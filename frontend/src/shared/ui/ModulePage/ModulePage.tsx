import type { LucideIcon } from "lucide-react";
import styles from "./ModulePage.module.css";

type ModulePageProps = {
  eyebrow: string;
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
  icon: LucideIcon;
  tone?: "green" | "gold" | "blue";
};

export function ModulePage({
  eyebrow,
  title,
  description,
  emptyTitle,
  emptyDescription,
  icon: Icon,
  tone = "green",
}: ModulePageProps) {
  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>{eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </header>

      <div className={`${styles.canvas} ${styles[tone]}`}>
        <div className={styles.iconWrap}>
          <Icon size={26} strokeWidth={1.8} aria-hidden="true" />
        </div>
        <h2>{emptyTitle}</h2>
        <p>{emptyDescription}</p>
        <span className={styles.status}>Module prêt à être connecté</span>
      </div>
    </section>
  );
}
