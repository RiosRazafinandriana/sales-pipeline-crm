import { FileText, Mail, PenLine } from "lucide-react";
import { NavLink } from "react-router-dom";
import styles from "./SettingsTabs.module.css";

type SettingsTabsProps = {
  placement?: "page" | "header";
};

export function SettingsTabs({ placement = "page" }: SettingsTabsProps) {
  return (
    <nav
      className={`${styles.tabs} ${placement === "header" ? styles.headerTabs : ""}`}
      aria-label="Sections des paramètres"
    >
      <NavLink
        to="/commercial/settings/quotes"
        className={({ isActive }) => (isActive ? styles.active : undefined)}
      >
        <FileText size={15} />
        Modèle de devis
      </NavLink>
      <NavLink
        to="/commercial/settings/mail"
        className={({ isActive }) => (isActive ? styles.active : undefined)}
      >
        <Mail size={15} />
        Compte e-mail
      </NavLink>
      <NavLink
        to="/commercial/settings/mail-templates"
        className={({ isActive }) => (isActive ? styles.active : undefined)}
      >
        <PenLine size={15} />
        Modèles e-mail
      </NavLink>
    </nav>
  );
}
