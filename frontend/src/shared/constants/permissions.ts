import { ROLES, type AppRole } from "./roles";

export type Permission =
  | "admin:access"
  | "client:access"
  | "commercial:access"
  | "leads:read"
  | "quotes:read"
  | "automations:read"
  | "commercials:manage"
  | "users:manage"
  | "tenants:manage"
  | "projects:manage";

export const rolePermissions: Record<AppRole, Permission[]> = {
  [ROLES.admin]: [
    "admin:access",
    "leads:read",
    "quotes:read",
    "automations:read",
    "commercials:manage",
    "users:manage",
    "tenants:manage",
    "projects:manage",
  ],
  [ROLES.client]: [
    "client:access",
    "leads:read",
    "quotes:read",
    "automations:read",
    "commercials:manage",
  ],
  [ROLES.commercial]: ["commercial:access", "leads:read", "quotes:read"],
};

export function roleHasPermission(
  role: string | null | undefined,
  permission: Permission,
) {
  if (!role || !(role in rolePermissions)) return false;
  return rolePermissions[role as AppRole].includes(permission);
}
