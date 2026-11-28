import { describe, expect, it } from "vitest";
import type { CommercialLead } from "./commercialDashboard.types";
import { buildCommercialAction } from "./commercialActionEngine";
import { createPipelineFallbackAction } from "./commercialActionPresentation";
import { ACTION_FILTERS } from "./commercialDashboard.constants";

function lead(overrides: Partial<CommercialLead> = {}): CommercialLead {
  return {
    id: "lead-1",
    version: 1,
    leadStatus: "en_qualification",
    company: "Prospect test",
    createdAt: "2026-11-27T07:00:00.000Z",
    description: "Projet test",
    email: "prospect@example.com",
    phone: "+261330000000",
    country: "MG",
    countryCode: "MG",
    source: "web",
    action: "",
    score: 50,
    callCount: 0,
    messageCount: 0,
    hasCallSummary: false,
    hasCallRecording: false,
    isPriority: false,
    priority: "Moyenne",
    comments: [],
    interactions: [],
    customFields: {},
    ...overrides,
  };
}

describe("commercialActionEngine", () => {
  it("présente un premier contact au lieu d'un rappel planifié en qualification", () => {
    const action = buildCommercialAction(lead());
    expect(action?.statusLabel).toBe("APPEL");
    expect(action?.contextLabel).toBe("Premier contact à effectuer");
  });

  it("classe une carte à recontacter dans la catégorie rappels", () => {
    const action = buildCommercialAction(
      lead({
        leadStatus: "a_recontacter",
        interactions: [
          {
            id: "reminder",
            type: "rappel",
            authorType: "commercial",
            plannedAt: "2026-11-29T09:00:00.000Z",
            createdAt: "2026-11-27T09:00:00.000Z",
          },
        ],
        reminderAt: "2026-11-29T09:00:00.000Z",
      }),
    );
    expect(action?.category).toBe("reminder");
    expect(action?.statusLabel).toBe("RAPPEL");
    expect(action?.contextLabel).toBe("Rappel planifié");
  });

  it("affiche un rappel à planifier pour une ancienne carte incomplète", () => {
    const action = buildCommercialAction(
      lead({ leadStatus: "a_recontacter" }),
    );
    expect(action?.contextLabel).toBe("Rappel à planifier");
    expect(action?.deadlineLabel).toBe("Rappel à planifier");
  });

  it("donne la priorité au paiement d'un devis signé", () => {
    const action = buildCommercialAction(
      lead({
        customFields: { appointment_type: "rdv_closing" },
        quote: {
          id: "quote-1",
          number: "DEV-001",
          status: "signé",
          amountTtc: 1_000,
          paidAmount: 0,
          paymentStatus: "unpaid",
          currency: "EUR",
          documentUrl: "/quote.pdf",
          fileName: "quote.pdf",
          createdAt: "2026-11-27T08:00:00.000Z",
        },
      }),
    );
    expect(action?.primaryKind).toBe("record-payment");
    expect(action?.contextLabel).toBe("Paiement à enregistrer");
  });

  it("classe l'action de rappel de secours dans la bonne catégorie", () => {
    const action = createPipelineFallbackAction(
      lead({ leadStatus: "a_recontacter" }),
    );
    expect(action.category).toBe("reminder");
    expect(action.id).toContain("prepare-reminder");
  });

  it("expose un filtre dédié aux rappels", () => {
    expect(ACTION_FILTERS).toContainEqual({ id: "reminder", label: "Rappels" });
  });
});
