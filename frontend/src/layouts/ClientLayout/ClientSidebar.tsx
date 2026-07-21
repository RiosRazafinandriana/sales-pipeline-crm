import { NavLink } from "react-router-dom";
import { ChevronRight, LogOut } from "lucide-react";
import logo from "/monetiq_flow_logo.png";
import { useProject } from "@/app/providers/useProject";
import { useAuth } from "@/features/auth/session/useAuth";
import { useLogout } from "@/features/auth/logout/useLogout";
import { roleHasPermission } from "@/shared/constants/permissions";
import { clientNavigation } from "@/portals/client/navigation";
import styles from "../portalLayout.module.css";

function getInitials(email: string): string {
  const name = email.split("@")[0];
  const parts = name.split(/[._-]/);
  return parts.length >= 2
    ? (parts[0][0] + parts[1][0]).toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

export function ClientSidebar() {
  const { user } = useAuth();
  const { projects, currentProject, selectProject } = useProject();
  const logout = useLogout();

  const email = user?.email ?? "";
  const initials = getInitials(email);

  return (
    <aside className={styles.sidebar}>
      {/* Brand Header */}
      <div className={styles.brand}>
        <img src={logo} alt="Monetiq Flow" className={styles.logo} />
        <div>
          <p className={styles.brandName}>Monetiq Flow</p>
        </div>
      </div>

      {/* Workspace / Projects Section */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <span>Projets</span>
        </div>

        {projects.map((project) => (
          <button
            key={project.id}
            className={`${styles.tenantButton} ${
              currentProject?.id === project.id ? styles.tenantButtonActive : ""
            }`}
            type="button"
            onClick={() => selectProject(project.id)}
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
      </section>

      {/* Navigation Links */}
      <nav className={styles.nav} aria-label="Navigation client">
        <div className={styles.sectionHeader}>Menu</div>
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
                className={({ isActive }) =>
                  `${styles.navItem} ${isActive ? styles.navItemActive : ""}`
                }
              >
                <Icon size={16} strokeWidth={1.75} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
      </nav>

      {/* User Footer Profile */}
      <div className={styles.profile}>
        <div className={styles.avatar}>{initials}</div>
        <div className={styles.profileInfo}>
          <strong>{email}</strong>
          <span>{user?.role ?? "Utilisateur"}</span>
        </div>
        <button
          className={styles.logoutBtn}
          onClick={logout}
          title="Se déconnecter"
          type="button"
        >
          <LogOut size={14} />
        </button>
      </div>
    </aside>
  );
}
