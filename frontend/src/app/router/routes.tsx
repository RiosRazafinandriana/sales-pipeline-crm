import { Navigate } from "react-router-dom";
import { AuthGuard } from "@/app/guards/AuthGuard";
import { PortalGuard } from "@/app/guards/PortalGuard";
import { TenantGuard } from "@/app/guards/TenantGuard";
import LoginPage from "@/features/auth/login/LoginPage";
import UnauthorizedPage from "@/features/auth/permissions/UnauthorizedPage";
import { routes } from "@/shared/constants/routes";
import { adminRoutes } from "@/portals/admin/routes";
import { clientRoutes } from "@/portals/client/routes";
import { commercialRoutes } from "@/portals/commercial/routes";

export const appRoutes = [
  { path: routes.login, element: <LoginPage /> },
  { path: routes.unauthorized, element: <UnauthorizedPage /> },
  {
    element: <AuthGuard />,
    children: [
      { path: "/", element: <PortalGuard /> },
      { path: "/dashboard", element: <Navigate to={routes.clientDashboard} replace /> },
      { path: "/admin", element: <Navigate to={routes.adminDashboard} replace /> },
      {
        element: <TenantGuard />,
        children: [clientRoutes, adminRoutes, commercialRoutes],
      },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
];
