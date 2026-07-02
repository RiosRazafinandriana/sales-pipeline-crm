import { NavLink } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import logo from "/monetiq_flow_logo.png";
import { useTenant } from "@/app/providers/useTenant";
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
  const { session, user } = useAuth();
  const { tenants, currentTenant, setCurrentTenantId } = useTenant();
  const logout = useLogout();

  const email = session?.user.email ?? "";
  const initials = getInitials(email);
  const displayName = session?.user.user_metadata?.full_name ?? email;

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <img src={logo} alt="Monetiq Flow" className={styles.logo} />
        <div>
          <p className={styles.brandName}>Monetiq Flow</p>
          <p className={styles.brandMeta}>CRM</p>
        </div>
      </div>

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <span>Domaines clients</span>
          <span>+</span>
        </div>

        {tenants.map((tenant) => (
          <button
            key={tenant.id}
            className={`${styles.tenantButton} ${
              currentTenant?.id === tenant.id ? styles.tenantButtonActive : ""
            }`}
            type="button"
            onClick={() => setCurrentTenantId(tenant.id)}
          >
            <span className={styles.tenantInitial}>{tenant.initial}</span>
            <span className={styles.tenantText}>
              <strong>{tenant.name}</strong>
              <span>{tenant.detail}</span>
            </span>
            <span>›</span>
          </button>
        ))}
      </section>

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
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
      </nav>

      <div className={styles.profile}>
        <div className={styles.avatar}>{initials}</div>
        <div>
          <strong>{displayName}</strong>
          <span>{user?.role ?? "Utilisateur"}</span>
        </div>
        <ChevronDown size={18} onClick={logout} />
      </div>
    </aside>
  );
}
