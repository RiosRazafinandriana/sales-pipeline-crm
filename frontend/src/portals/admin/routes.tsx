import { Navigate } from "react-router-dom";
import { PermissionGuard } from "@/app/guards/PermissionGuard";
import { AdminLayout } from "@/layouts/AdminLayout/AdminLayout";
import { ROLES } from "@/shared/constants/roles";
import AdminDashboardPage from "./dashboard/AdminDashboardPage";

export const adminRoutes = {
  path: "/admin",
  element: (
    <PermissionGuard allowedRoles={[ROLES.admin]}>
      <AdminLayout />
    </PermissionGuard>
  ),
  children: [
    { index: true, element: <Navigate to="/admin/dashboard" replace /> },
    { path: "dashboard", element: <AdminDashboardPage /> },
  ],
};
