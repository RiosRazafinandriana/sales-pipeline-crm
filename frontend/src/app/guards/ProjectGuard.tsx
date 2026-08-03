import type { ReactNode } from "react";
import { Navigate, Outlet } from "react-router-dom";

import { useProject } from "@/app/providers/useProject";
import { routes } from "@/shared/constants/routes";

type ProjectGuardProps = {
  children?: ReactNode;
};

export function ProjectGuard({ children }: ProjectGuardProps) {
  const { currentProject, loading, error } = useProject();

  if (loading) {
    return null;
  }

  if (error || !currentProject) {
    return <Navigate to={routes.unauthorized} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
