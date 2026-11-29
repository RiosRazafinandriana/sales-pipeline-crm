import { useState } from "react";
import { NavLink } from "react-router-dom";
import { LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import logo from "/monetiq_flow_logo.png";
import { env } from "@/app/config/env";
import { useAuth } from "@/features/auth/session/useAuth";
import { useLogout } from "@/features/auth/logout/useLogout";
import { roleHasPermission } from "@/shared/constants/permissions";
import { SupportLink } from "@/shared/ui/SupportLink/SupportLink";
import { adminNavigation } from "@/portals/admin/navigation";
import styles from "../portalLayout.module.css";

export function AdminSidebar() {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { user } = useAuth();
  const logout = useLogout();
  const email = user?.email ?? "admin@monetiqflow.fr";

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
            <span className={styles.brandMeta}>Administration</span>
          </div>
        </div>
        <button
          className={styles.collapseButton}
          type="button"
          onClick={() => setIsCollapsed((value) => !value)}
          aria-label={isCollapsed ? "Élargir la sidebar" : "Réduire la sidebar"}
        >
          {isCollapsed ? (
            <PanelLeftOpen size={17} />
          ) : (
            <PanelLeftClose size={17} />
          )}
        </button>
      </div>

      <div className={styles.sidebarScrollArea}>
        <nav className={styles.nav} aria-label="Navigation admin">
          <div className={styles.sectionHeader}>Navigation</div>
          {adminNavigation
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
        <div className={styles.avatar}>AD</div>
        <div className={styles.profileInfo}>
          <strong>{email}</strong>
          <span>Administrateur</span>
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
