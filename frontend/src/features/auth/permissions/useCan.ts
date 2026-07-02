import {
  roleHasPermission,
  type Permission,
} from "@/shared/constants/permissions";
import { useAuth } from "../session/useAuth";

export function useCan(permission: Permission) {
  const { user } = useAuth();
  return roleHasPermission(user?.role, permission);
}
