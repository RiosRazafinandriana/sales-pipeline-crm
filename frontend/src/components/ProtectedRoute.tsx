// components/ProtectedRoute.tsx
import { Navigate } from "react-router-dom";
import { ScaleLoader } from "react-spinners";
import { useAuth } from "../context/useAuth";

interface Props {
  children: React.ReactNode;
  allowedRoles?: string[];
}

export default function ProtectedRoute({ children, allowedRoles }: Props) {
  const { session, role, loading } = useAuth();

  if (loading || (session && allowedRoles && role === null))
    return (
      <div className="loaderOverlay">
        <ScaleLoader color="#f5bc18" />
      </div>
    );

  if (!session) return <Navigate to="/login" replace />;

  if (allowedRoles && !allowedRoles.includes(role ?? ""))
    return <Navigate to="/unauthorized" replace />;

  return <>{children}</>;
}
