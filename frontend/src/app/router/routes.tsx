import { Navigate } from "react-router-dom";
import { AuthGuard } from "@/app/guards/AuthGuard";
import { PortalGuard } from "@/app/guards/PortalGuard";
import { ProjectGuard } from "@/app/guards/ProjectGuard";
import LoginPage from "@/features/auth/login/LoginPage";
import UnauthorizedPage from "@/features/auth/permissions/UnauthorizedPage";
import { routes } from "@/shared/constants/routes";
import { adminRoutes } from "@/portals/admin/routes";
import { clientRoutes } from "@/portals/client/routes";
import { commercialRoutes } from "@/portals/commercial/routes";
import QuoteConsultationPage from "@/public/quotes/QuoteConsultationPage";
import SignatureVerificationPage from "@/public/quotes/SignatureVerificationPage";

export const appRoutes = [
  { path: "/devis/consult/:token", element: <QuoteConsultationPage /> },
  // Cible du QR code du devis signé : publique et sans jeton, elle n'expose
  // qu'un verdict d'intégrité, jamais le devis.
  {
    path: "/devis/verification/:signatureId",
    element: <SignatureVerificationPage />,
  },
  { path: routes.login, element: <LoginPage /> },
  { path: routes.unauthorized, element: <UnauthorizedPage /> },
  {
    element: <AuthGuard />,
    children: [
      { path: "/", element: <PortalGuard /> },
      { path: "/dashboard", element: <PortalGuard /> },
      {
        path: "/commercial/devis/:quoteId/preview",
        element: <QuoteConsultationPage mode="commercial-preview" />,
      },
      { path: "/admin", element: <Navigate to={routes.adminDashboard} replace /> },
      {
        element: <ProjectGuard />,
        children: [commercialRoutes],
      },
      // Le portail client porte sa propre garde projet en interne : sa page
      // Commerciaux est à périmètre compte et doit s'afficher même quand aucun
      // projet n'est sélectionné.
      clientRoutes,
      adminRoutes,
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
];
