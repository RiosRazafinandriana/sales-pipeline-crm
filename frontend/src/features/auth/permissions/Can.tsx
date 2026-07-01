import type { ReactNode } from "react";
import type { Permission } from "@/shared/constants/permissions";
import { useCan } from "./useCan";

type CanProps = {
  permission: Permission;
  children: ReactNode;
  fallback?: ReactNode;
};

export function Can({ permission, children, fallback = null }: CanProps) {
  return useCan(permission) ? <>{children}</> : <>{fallback}</>;
}
