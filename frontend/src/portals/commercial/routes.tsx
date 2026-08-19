import { Navigate } from "react-router-dom";
import { PermissionGuard } from "@/app/guards/PermissionGuard";
import { lazyRouteElement } from "@/app/router/lazyRouteElement";
import { CommercialLayout } from "@/layouts/CommercialLayout/CommercialLayout";
import { ROLES } from "@/shared/constants/roles";

export const commercialRoutes = {
  path: "/commercial",
  element: (
    <PermissionGuard allowedRoles={[ROLES.commercial]}>
      <CommercialLayout />
    </PermissionGuard>
  ),
  children: [
    { index: true, element: <Navigate to="/commercial/dashboard" replace /> },
    {
      path: "dashboard",
      element: lazyRouteElement(
        () => import("./dashboard/CommercialDashboardPage"),
      ),
    },
    {
      path: "leads",
      element: lazyRouteElement(() => import("./leads/LeadsPage")),
    },
    {
      path: "leads/:leadId",
      element: lazyRouteElement(() => import("./leads/LeadDetailsPage")),
    },
    {
      path: "devis",
      element: lazyRouteElement(() => import("./devis/DevisPage")),
    },
    {
      path: "devis/:devisId",
      element: lazyRouteElement(() => import("./devis/DevisDetailsPage")),
    },
    {
      path: "agenda",
      element: lazyRouteElement(() => import("./agenda/AgendaPage")),
    },
    {
      path: "automations",
      element: lazyRouteElement(() => import("./automations/AutomationsPage")),
    },
    {
      path: "aide",
      element: lazyRouteElement(() => import("./help/HelpCenterPage")),
    },
    {
      path: "mail/new",
      element: lazyRouteElement(() => import("./mail/ComposeMailPage")),
    },
    {
      path: "settings",
      element: <Navigate to="/commercial/settings/quotes" replace />,
    },
    {
      path: "settings/quotes",
      element: lazyRouteElement(
        () => import("./settings/QuoteTemplateSettingsPage"),
      ),
    },
    {
      path: "settings/mail",
      element: lazyRouteElement(() => import("./settings/MailSettingsPage")),
    },
    {
      path: "settings/mail-templates",
      element: lazyRouteElement(
        () => import("./settings/MailTemplateSettingsPage"),
        undefined,
        "Chargement du studio e-mail…",
      ),
    },
  ],
};
