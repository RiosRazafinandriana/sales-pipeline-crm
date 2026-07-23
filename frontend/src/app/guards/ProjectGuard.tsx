import type { ReactNode } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { ScaleLoader } from "react-spinners";
import { useProject } from "@/app/providers/useProject";
import { routes } from "@/shared/constants/routes";

type ProjectGuardProps = {
  children?: ReactNode;
};

export function ProjectGuard({ children }: ProjectGuardProps) {
  const { currentProject, loading, error } = useProject();

  if (loading) {
    return (
      <div className="loaderOverlay">
        <ScaleLoader color="var(--brand-gold-light)" />
      </div>
    );
  }

  if (error || !currentProject) {
    return <Navigate to={routes.login} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
