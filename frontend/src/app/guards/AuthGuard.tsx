import type { ReactNode } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { ScaleLoader } from "react-spinners";
import { useAuth } from "@/features/auth/session/useAuth";
import { routes } from "@/shared/constants/routes";

type AuthGuardProps = {
  children?: ReactNode;
};

export function AuthGuard({ children }: AuthGuardProps) {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="loaderOverlay">
        <ScaleLoader color="#f5bc18" />
      </div>
    );
  }

  if (!session) return <Navigate to={routes.login} replace />;

  return children ? <>{children}</> : <Outlet />;
}
