/* eslint-disable react-refresh/only-export-components */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  ProjectContext,
  type ProjectContextValue,
} from "@/app/providers/ProjectContext";
import { AuthContext, type AuthContextType } from "@/features/auth/session/AuthContext";
import { CommercialHeader } from "@/layouts/CommercialLayout/CommercialHeader";
import { CommercialSidebar } from "@/layouts/CommercialLayout/CommercialSidebar";
import layoutStyles from "@/layouts/portalLayout.module.css";
import CommercialDashboardPage from "@/portals/commercial/dashboard/CommercialDashboardPage";
import ComposeMailPage from "@/portals/commercial/mail/ComposeMailPage";
import MailSettingsPage from "@/portals/commercial/settings/MailSettingsPage";
import QuoteTemplateSettingsPage from "@/portals/commercial/settings/QuoteTemplateSettingsPage";
import { queryKeys } from "@/shared/api/queryKeys";
import { ThemeProvider } from "@/shared/theme/ThemeProvider";
import { THEME_STORAGE_KEY } from "@/shared/theme/theme";
import "@/index.css";

const queryParams = new URLSearchParams(window.location.search);
const themeFromQuery = queryParams.get("theme");
if (themeFromQuery === "dark" || themeFromQuery === "light") {
  window.localStorage.setItem(THEME_STORAGE_KEY, themeFromQuery);
  document.documentElement.dataset.theme = themeFromQuery;
}

const mockAuth: AuthContextType = {
  user: {
    id: "qa-commercial",
    email: "alexandre.moreau@monetiqflow.fr",
    role: "commercial",
    isActive: true,
  },
  loading: false,
  isAuthenticated: true,
  error: null,
  login: async () => {
    throw new Error("Indisponible dans le rendu QA");
  },
  logout: async () => undefined,
};

const mockProject: ProjectContextValue = {
  projects: [
    {
      id: "qa-project",
      name: "Monetiq Flow",
      slug: "monetiq-flow",
      status: "active",
      callingMode: "fake_softphone",
    },
  ],
  currentProject: {
    id: "qa-project",
    name: "Monetiq Flow",
    slug: "monetiq-flow",
    status: "active",
    callingMode: "fake_softphone",
  },
  loading: false,
  error: null,
  selectProject: () => undefined,
  updateProject: () => undefined,
};

const qaPage = queryParams.get("page");
const mailConnected = queryParams.get("account") !== "disconnected";
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false },
  },
});

queryClient.setQueryData(
  queryKeys.mailAccount.current,
  mailConnected
    ? {
        connected: true,
        provider: "GMAIL",
        email: "alexandre.moreau@monetiqflow.fr",
        connectedAt: "2026-07-27T08:30:00.000Z",
      }
    : { connected: false },
);

queryClient.setQueryData(queryKeys.quotes.template("qa-project"), {
  id: "qa-quote-template",
  projectId: "qa-project",
  name: "Modèle premium Monetiq Flow",
  issuerName: "Monetiq Flow",
  issuerAddress: "24 avenue de l'Opéra\n75001 Paris",
  issuerEmail: "devis@monetiqflow.fr",
  issuerPhone: "+33 1 84 80 20 20",
  issuerRegistration: "SIRET 123 456 789 00010",
  defaultSubject: "Proposition commerciale pour {{client}}",
  defaultIntroduction:
    "Suite à nos échanges, nous avons le plaisir de vous présenter cette proposition personnalisée.",
  defaultTerms: "Acompte de 30 % à la signature. Solde à la livraison.",
  footerText: "Monetiq Flow · Votre croissance, orchestrée.",
  currency: "EUR",
  defaultTaxRate: 20,
  validityDays: 30,
  accentColor: "#1F7A5C",
  defaultLineItems: [
    { description: "Accompagnement stratégique", quantity: 1, unitPriceHt: 1800 },
    { description: "Mise en œuvre et suivi", quantity: 2, unitPriceHt: 650 },
  ],
  updatedAt: "2026-07-27T08:30:00.000Z",
});

const QaPage =
  qaPage === "mail-settings"
    ? MailSettingsPage
    : qaPage === "quote-settings"
      ? QuoteTemplateSettingsPage
    : qaPage === "mail-compose"
      ? ComposeMailPage
      : CommercialDashboardPage;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <BrowserRouter>
        <QueryClientProvider client={queryClient}>
          <AuthContext.Provider value={mockAuth}>
            <ProjectContext.Provider value={mockProject}>
              <div className={layoutStyles.shell}>
                <CommercialSidebar />
                <div className={layoutStyles.content}>
                  <CommercialHeader />
                  <main className={layoutStyles.main}>
                    <QaPage />
                  </main>
                </div>
              </div>
            </ProjectContext.Provider>
          </AuthContext.Provider>
        </QueryClientProvider>
      </BrowserRouter>
    </ThemeProvider>
  </StrictMode>,
);
