import { RouterProvider } from "react-router-dom";
import { useCallback, useState, type ReactNode } from "react";
import { AppProviders } from "./providers/AppProviders";
import { useProject } from "./providers/useProject";
import { router } from "./router/router";
import { useAuth } from "@/features/auth/session/useAuth";
import MonetiqBootLoader from "@/shared/ui/loader/MonetiqBootLoader";

const BOOT_LOADER_SEEN_KEY = "monetiq-flow-boot-loader-seen";

type SaasBootGateProps = {
  children: ReactNode;
};

function SaasBootGate({ children }: SaasBootGateProps) {
  const { loading: authLoading, isAuthenticated } = useAuth();
  const { loading: projectLoading } = useProject();
  const [bootCompleted, setBootCompleted] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(BOOT_LOADER_SEEN_KEY) === "true";
  });

  const loading = authLoading || (isAuthenticated && projectLoading);
  const shouldShowBoot = isAuthenticated && !bootCompleted;

  const completeBoot = useCallback(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(BOOT_LOADER_SEEN_KEY, "true");
    }
    setBootCompleted(true);
  }, []);

  return (
    <>
      {children}
      {shouldShowBoot && (
        <MonetiqBootLoader
          loading={loading}
          message="Préparation de votre espace"
          minimumDuration={5000}
          onExited={completeBoot}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <AppProviders>
      <SaasBootGate>
        <RouterProvider router={router} />
      </SaasBootGate>
    </AppProviders>
  );
}
