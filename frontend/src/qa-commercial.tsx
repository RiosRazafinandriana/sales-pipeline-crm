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
    },
  ],
  currentProject: {
    id: "qa-project",
    name: "Monetiq Flow",
    slug: "monetiq-flow",
    status: "active",
  },
  loading: false,
  error: null,
  selectProject: () => undefined,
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

const QaPage =
  qaPage === "mail-settings"
    ? MailSettingsPage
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
