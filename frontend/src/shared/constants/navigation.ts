import { ROLES, type AppRole } from "./roles";

export function isProjectScopedRole(role: AppRole | string | null | undefined) {
  return role === ROLES.client || role === ROLES.commercial;
}

export function getDashboardPathForRole(role: AppRole | string | null | undefined) {
  switch (role) {
    case ROLES.admin:
      return "/admin/users";
    case ROLES.commercial:
      return "/commercial/dashboard?view=pipeline";
    case ROLES.client:
      return "/client/dashboard";
    default:
      return "/unauthorized";
  }
}
