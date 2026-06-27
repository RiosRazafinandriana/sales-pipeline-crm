// Sidebar.tsx
import React, { useState } from "react";
import styles from "./style.module.css";
import logo from "../../../public/monetiq_flow_logo.png";
import {
  BarChart3,
  Bot,
  CreditCard,
  FileText,
  Settings,
  Users,
  ChevronDown,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../config/supabaseClient";
import { useNavigate } from "react-router-dom";
interface NavItem {
  id: string;
  icon?: LucideIcon;
  label: string;
}

const topItems: NavItem[] = [
  { id: "leads", icon: Users, label: "Leads" },
  { id: "automation", icon: Bot, label: "Automatisation" },
  { id: "quotes", icon: FileText, label: "Devis" },
  { id: "payments", icon: CreditCard, label: "Paiements" },
  { id: "reports", icon: BarChart3, label: "Rapports" },
  { id: "settings", icon: Settings, label: "Paramètres" },
];

const workspaces = [
  {
    id: "celebrations",
    initial: "C",
    name: "Celebrations Voyages",
    detail: "Domaine client",
  },
  {
    id: "elegances",
    initial: "L",
    name: "Les Elegances",
    detail: "Domaine client",
  },
];

function getInitials(email: string): string {
  const name = email.split("@")[0];
  const parts = name.split(/[._-]/);
  return parts.length >= 2
    ? (parts[0][0] + parts[1][0]).toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

const Sidebar: React.FC = () => {
  const [active, setActive] = useState<string>("");
  const [activeWorkspace, setActiveWorkspace] =
    useState<string>("celebrations");
  const { session } = useAuth();
  const navigate = useNavigate();

  if (!session) return null;

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/login");
  };

  const initials = getInitials(session.user.email ?? "");
  const displayName =
    session.user.user_metadata?.full_name ?? session.user.email;

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <div className={styles.logo}>
          <img src={logo} alt="Monetiq Flow" className={styles.logoImage} />
        </div>
        <div>
          <p className={styles.brandName}>Monetiq Flow</p>
          <p className={styles.brandMeta}>CRM</p>
        </div>
      </div>

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <span>Domaines clients</span>
          <button
            className={styles.addButton}
            type="button"
            aria-label="Ajouter un domaine"
          >
            +
          </button>
        </div>

        <div className={styles.workspaceList}>
          {workspaces.map((workspace) => (
            <button
              key={workspace.id}
              className={`${styles.workspaceItem} ${
                activeWorkspace === workspace.id ? styles.workspaceActive : ""
              }`}
              type="button"
              onClick={() => setActiveWorkspace(workspace.id)}
            >
              <span className={styles.workspaceInitial}>
                {workspace.initial}
              </span>
              <span className={styles.workspaceText}>
                <span className={styles.workspaceName}>{workspace.name}</span>
                <span className={styles.workspaceDetail}>
                  {workspace.detail}
                </span>
              </span>
              {activeWorkspace === workspace.id && (
                <span className={styles.workspaceArrow}>›</span>
              )}
            </button>
          ))}
        </div>
      </section>

      <nav className={styles.nav}>
        <p className={styles.navLabel}>Menu</p>

        {topItems.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              className={`${styles.navItem} ${
                active === item.id ? styles.active : ""
              }`}
              type="button"
              onClick={() => setActive(item.id)}
              aria-label={item.label}
              aria-current={active === item.id ? "page" : undefined}
            >
              <span className={styles.navIcon}>
                {Icon && <Icon size={18} strokeWidth={2} />}
              </span>

              <span className={styles.navText}>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className={styles.profile}>
        <div className={styles.avatar}>{initials}</div>
        <div className={styles.profileText}>
          <span>{displayName}</span>
          <small>Admin</small>
        </div>
        <ChevronDown size={18} onClick={handleLogout} />
      </div>
    </aside>
  );
};

export default Sidebar;
