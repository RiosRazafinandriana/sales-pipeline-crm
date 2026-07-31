import { RouterProvider } from "react-router-dom";
import { useCallback, useState, type ReactNode } from "react";
import { AppProviders } from "./providers/AppProviders";
import { useProject } from "./providers/useProject";
import { router } from "./router/router";
import { useAuth } from "@/features/auth/session/useAuth";
import MonetiqBootLoader from "@/shared/ui/loader/MonetiqBootLoader";

type SaasBootGateProps = {
  children: ReactNode;
};

function SaasBootGate({ children }: SaasBootGateProps) {
  const { loading: authLoading, isAuthenticated } = useAuth();
  const { loading: projectLoading } = useProject();
  const [bootCompleted, setBootCompleted] = useState(false);
  const loading = authLoading || (isAuthenticated && projectLoading);
  const completeBoot = useCallback(() => setBootCompleted(true), []);

  return (
    <>
      {children}
      {!bootCompleted && (
        <MonetiqBootLoader
          loading={loading}
          message="Préparation de votre espace"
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
