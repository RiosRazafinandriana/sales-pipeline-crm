import { NavLink } from "react-router-dom";
import logo from "/monetiq_flow_logo.png";
import { useAuth } from "@/features/auth/session/useAuth";
import { roleHasPermission } from "@/shared/constants/permissions";
import { adminNavigation } from "@/portals/admin/navigation";
import styles from "../portalLayout.module.css";

export function AdminSidebar() {
  const { user } = useAuth();

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <img src={logo} alt="Monetiq Flow" className={styles.logo} />
        <div>
          <p className={styles.brandName}>Admin</p>
          <p className={styles.brandMeta}>Monetiq Flow</p>
        </div>
      </div>

      <nav className={styles.nav} aria-label="Navigation admin">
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
                className={({ isActive }) =>
                  `${styles.navItem} ${isActive ? styles.navItemActive : ""}`
                }
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
      </nav>
    </aside>
  );
}
