import { lazy, Suspense } from "react";

const MailTemplateSettingsPage = lazy(
  () => import("./MailTemplateSettingsPage"),
);

export default function MailTemplateSettingsRoute() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            height: "100%",
            display: "grid",
            placeItems: "center",
            color: "var(--text-muted)",
            background: "var(--bg-app)",
            fontSize: 12,
          }}
        >
          Chargement du studio e-mail...
        </div>
      }
    >
      <MailTemplateSettingsPage />
    </Suspense>
  );
}
