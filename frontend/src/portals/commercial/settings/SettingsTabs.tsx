import { FileText, Mail } from "lucide-react";
import { NavLink } from "react-router-dom";
import styles from "./SettingsTabs.module.css";

export function SettingsTabs() {
  return (
    <nav className={styles.tabs} aria-label="Sections des paramètres">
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
    </nav>
  );
}
