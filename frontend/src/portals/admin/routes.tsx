import { Navigate } from "react-router-dom";
import { PermissionGuard } from "@/app/guards/PermissionGuard";
import { lazyRouteElement } from "@/app/router/lazyRouteElement";
import { AdminLayout } from "@/layouts/AdminLayout/AdminLayout";
import { ROLES } from "@/shared/constants/roles";

export const adminRoutes = {
  path: "/admin",
  element: (
    <PermissionGuard allowedRoles={[ROLES.admin]}>
      <AdminLayout />
    </PermissionGuard>
  ),
  children: [
    { index: true, element: <Navigate to="/admin/dashboard" replace /> },
    {
      path: "dashboard",
      element: lazyRouteElement(() => import("./dashboard/AdminDashboardPage")),
    },
    {
      path: "users",
      element: lazyRouteElement(() => import("./users/AdminUsersPage")),
    },
    {
      path: "projects",
      element: lazyRouteElement(() => import("./projects/AdminProjectsPage")),
    },
    {
      path: "projects/:projectId",
      element: lazyRouteElement(() => import("./projects/AdminProjectDetailPage")),
    },
  ],
};
