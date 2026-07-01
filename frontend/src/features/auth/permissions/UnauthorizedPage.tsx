import { useNavigate } from "react-router-dom";
import { routes } from "@/shared/constants/routes";

export default function UnauthorizedPage() {
  const navigate = useNavigate();

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0F111A",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 40,
      }}
    >
      <div style={{ textAlign: "center", maxWidth: 420, width: "100%" }}>
        <div
          style={{
            width: 72,
            height: 72,
            borderRadius: 20,
            background: "rgba(227,75,74,0.1)",
            border: "0.5px solid rgba(227,75,74,0.25)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 24px",
          }}
        >
          <i
            className="ti ti-shield-off"
            style={{ fontSize: 32, color: "#E24B4A" }}
          />
        </div>

        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            background: "rgba(227,75,74,0.1)",
            border: "0.5px solid rgba(227,75,74,0.2)",
            borderRadius: 100,
            padding: "4px 12px",
            fontSize: 11,
            color: "#E24B4A",
            fontWeight: 500,
            marginBottom: 20,
          }}
        >
          <i className="ti ti-lock" style={{ fontSize: 12 }} />
          Accès refusé
        </div>

        <h1
          style={{
            fontSize: 26,
            fontWeight: 500,
            color: "#fff",
            margin: "0 0 10px",
          }}
        >
          Page non autorisée
        </h1>
        <p
          style={{
            fontSize: 14,
            color: "rgba(255,255,255,0.4)",
            lineHeight: 1.6,
            margin: "0 0 32px",
          }}
        >
          Vous n'avez pas les permissions nécessaires pour accéder à cette
          section. Contactez votre administrateur si vous pensez qu'il s'agit
          d'une erreur.
        </p>

        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          <button
            onClick={() => navigate(routes.clientDashboard)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              background: "#378ADD",
              color: "#fff",
              border: "none",
              borderRadius: 8,
              padding: "10px 20px",
              fontSize: 13,
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            <i className="ti ti-arrow-left" style={{ fontSize: 15 }} />
            Retour au tableau de bord
          </button>
          <button
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              background: "rgba(255,255,255,0.05)",
              color: "rgba(255,255,255,0.5)",
              border: "0.5px solid rgba(255,255,255,0.1)",
              borderRadius: 8,
              padding: "10px 20px",
              fontSize: 13,
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            <i className="ti ti-help" style={{ fontSize: 15 }} />
            Contacter le support
          </button>
        </div>

        <div
          style={{
            width: 40,
            height: 1,
            background: "rgba(255,255,255,0.06)",
            margin: "36px auto",
          }}
        />
      </div>
    </div>
  );
}
