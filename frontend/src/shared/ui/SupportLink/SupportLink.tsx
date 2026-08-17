import { LifeBuoy } from "lucide-react";
import styles from "./SupportLink.module.css";

type SupportLinkProps = {
  href: string | undefined;
  variant?: "sidebar" | "action";
  compact?: boolean;
  className?: string;
};

export function SupportLink({
  href,
  variant = "sidebar",
  compact = false,
  className,
}: SupportLinkProps) {
  const normalizedHref = href?.trim();

  if (!normalizedHref) return null;

  const label =
    variant === "action" ? "Contacter le support" : "Support technique";
  const variantClassName =
    variant === "action" ? styles.action : styles.sidebar;
  const compactClassName = compact ? styles.compact : "";

  return (
    <a
      href={normalizedHref}
      className={`${styles.link} ${variantClassName} ${compactClassName} ${className ?? ""}`.trim()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${label} (nouvel onglet)`}
      title={`${label} (nouvel onglet)`}
    >
      <span className={styles.icon} aria-hidden="true">
        <LifeBuoy size={17} strokeWidth={1.8} />
      </span>
      <span className={styles.label}>{label}</span>
    </a>
  );
}
