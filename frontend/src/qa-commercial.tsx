import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthContext, type AuthContextType } from "@/features/auth/session/AuthContext";
import { CommercialHeader } from "@/layouts/CommercialLayout/CommercialHeader";
import { CommercialSidebar } from "@/layouts/CommercialLayout/CommercialSidebar";
import layoutStyles from "@/layouts/portalLayout.module.css";
import CommercialDashboardPage from "@/portals/commercial/dashboard/CommercialDashboardPage";
import "@/index.css";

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

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthContext.Provider value={mockAuth}>
        <div className={layoutStyles.shell}>
          <CommercialSidebar />
          <div className={layoutStyles.content}>
            <CommercialHeader />
            <main className={layoutStyles.main}>
              <CommercialDashboardPage />
            </main>
          </div>
        </div>
      </AuthContext.Provider>
    </BrowserRouter>
  </StrictMode>,
);
