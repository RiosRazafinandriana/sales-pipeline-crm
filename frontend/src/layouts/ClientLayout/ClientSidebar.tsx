import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  ChevronDown,
  ChevronRight,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import logo from "/monetiq_flow_logo.png";
import { env } from "@/app/config/env";
import { useProject } from "@/app/providers/useProject";
import { useAuth } from "@/features/auth/session/useAuth";
import { useLogout } from "@/features/auth/logout/useLogout";
import { roleHasPermission } from "@/shared/constants/permissions";
import { SupportLink } from "@/shared/ui/SupportLink/SupportLink";
import { clientNavigation } from "@/portals/client/navigation";
import styles from "../portalLayout.module.css";

function getInitials(email: string): string {
  const name = email.split("@")[0];
  const parts = name.split(/[._-]/).filter(Boolean);

  return parts.length >= 2
    ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

export function ClientSidebar() {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(true);
  const { user } = useAuth();
  const { projects, currentProject, selectProject } = useProject();
  const logout = useLogout();

  const email = user?.email ?? "";
  const initials = getInitials(email);

  return (
    <aside
      className={`${styles.sidebar} ${
        isCollapsed ? styles.sidebarCollapsed : ""
      }`}
    >
      <div className={styles.brand}>
        <div className={styles.brandIdentity}>
          <span className={styles.logoContainer}>
            <img src={logo} alt="Monetiq Flow" className={styles.logo} />
          </span>

          <div className={styles.brandCopy}>
            <p className={styles.brandName}>Monetiq Flow</p>
            <span className={styles.brandMeta}>XR Technologie</span>
          </div>
        </div>

        <button
          className={styles.collapseButton}
          type="button"
          onClick={() => setIsCollapsed((value) => !value)}
          aria-label={isCollapsed ? "Élargir la sidebar" : "Réduire la sidebar"}
          title={isCollapsed ? "Élargir" : "Réduire"}
        >
          {isCollapsed ? (
            <PanelLeftOpen size={17} />
          ) : (
            <PanelLeftClose size={17} />
          )}
        </button>
      </div>

      <div className={styles.sidebarScrollArea}>
        <section className={styles.workspaceSection}>
          <button
            type="button"
            className={styles.workspaceTrigger}
            onClick={() => setProjectsOpen((value) => !value)}
            aria-expanded={projectsOpen}
          >
            <span className={styles.workspaceMark}>
              {currentProject?.name?.slice(0, 1).toUpperCase() ?? "M"}
            </span>

            <span className={styles.workspaceCopy}>
              <span className={styles.workspaceLabel}>Projet actif</span>
              <strong>
                {currentProject?.name ?? "Sélectionner un projet"}
              </strong>
            </span>

            <ChevronDown
              size={15}
              className={`${styles.workspaceChevron} ${
                projectsOpen ? styles.workspaceChevronOpen : ""
              }`}
            />
          </button>

          {projectsOpen && (
            <div className={styles.projectList}>
              {projects.map((project) => (
                <button
                  key={project.id}
                  className={`${styles.tenantButton} ${
                    currentProject?.id === project.id
                      ? styles.tenantButtonActive
                      : ""
                  }`}
                  type="button"
                  onClick={() => selectProject(project.id)}
                  title={project.name}
                >
                  <span className={styles.tenantInitial}>
                    {project.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className={styles.tenantText}>
                    <strong>{project.name}</strong>
                  </span>
                  <ChevronRight className={styles.chevron} size={14} />
                </button>
              ))}
            </div>
          )}
        </section>

        <nav className={styles.nav} aria-label="Navigation responsable">
          <div className={styles.sectionHeader}>Navigation</div>

          {clientNavigation
            .filter(
              (item) =>
                !item.permission ||
                roleHasPermission(user?.role, item.permission),
            )
            .map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={isCollapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `${styles.navItem} ${isActive ? styles.navItemActive : ""}`
                  }
                >
                  <span className={styles.navIcon}>
                    <Icon size={17} strokeWidth={1.8} />
                  </span>
                  <span className={styles.itemLabel}>{item.label}</span>
                </NavLink>
              );
            })}
        </nav>
      </div>

      {/*<SupportLink href={env.supportUrl} compact={isCollapsed} />*/}

      <div className={styles.profile}>
        <div className={styles.avatar}>{initials}</div>
        <div className={styles.profileInfo}>
          <strong>{email}</strong>
          <span>{user?.role === "client" ? "Responsable" : (user?.role ?? "Utilisateur")}</span>
        </div>
        <button
          className={styles.logoutBtn}
          onClick={logout}
          title="Se déconnecter"
          type="button"
          aria-label="Se déconnecter"
        >
          <LogOut size={15} />
        </button>
      </div>
    </aside>
  );
}
