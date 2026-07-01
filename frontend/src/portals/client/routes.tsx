import { Navigate } from "react-router-dom";
import { PermissionGuard } from "@/app/guards/PermissionGuard";
import { ClientLayout } from "@/layouts/ClientLayout/ClientLayout";
import { ROLES } from "@/shared/constants/roles";
import ClientDashboardPage from "./dashboard/ClientDashboardPage";

export const clientRoutes = {
  path: "/client",
  element: (
    <PermissionGuard allowedRoles={[ROLES.client]}>
      <ClientLayout />
    </PermissionGuard>
  ),
  children: [
    { index: true, element: <Navigate to="/client/dashboard" replace /> },
    { path: "dashboard", element: <ClientDashboardPage /> },
  ],
};
