import { ROLES, type AppRole } from "./roles";

export function isProjectScopedRole(role: AppRole | string | null | undefined) {
  return role === ROLES.client || role === ROLES.commercial;
}

export function getDashboardPathForRole(role: AppRole | string | null | undefined) {
  switch (role) {
    case ROLES.admin:
      return "/admin/dashboard";
    case ROLES.commercial:
      return "/commercial/dashboard";
    case ROLES.client:
      return "/client/dashboard";
    default:
      return "/unauthorized";
  }
}
