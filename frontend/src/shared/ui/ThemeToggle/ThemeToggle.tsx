import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/shared/theme/useTheme";
import styles from "./ThemeToggle.module.css";

type ThemeToggleProps = {
  className?: string;
  compact?: boolean;
};

export function ThemeToggle({
  className = "",
  compact = false,
}: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      className={`${styles.toggle} ${compact ? styles.compact : ""} ${className}`}
      type="button"
      onClick={toggleTheme}
      aria-label={
        isDark ? "Activer le thème clair" : "Activer le thème sombre"
      }
      title={isDark ? "Thème clair" : "Thème sombre"}
    >
      <span className={styles.icon} aria-hidden="true">
        {isDark ? <Moon size={17} /> : <Sun size={17} />}
      </span>
      {!compact && (
        <span className={styles.label}>{isDark ? "Sombre" : "Clair"}</span>
      )}
    </button>
  );
}
