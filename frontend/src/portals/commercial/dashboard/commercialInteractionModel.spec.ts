import { describe, expect, it } from "vitest";
import type {
  CommercialLead,
  LeadInteraction,
} from "./commercialDashboard.types";
import {
  getAppointmentContextLabel,
  getAppointmentType,
  getCallContextLabel,
  getLatestAppointmentFromInteractions,
  getLatestReminderFromInteractions,
  mergeLeadInteractions,
} from "./commercialInteractionModel";

function interaction(
  overrides: Partial<LeadInteraction> = {},
): LeadInteraction {
  return {
    id: "interaction-1",
    type: "appel",
    authorType: "commercial",
    createdAt: "2026-11-27T08:00:00.000Z",
    ...overrides,
  };
}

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

describe("commercialInteractionModel", () => {
  it("sélectionne le rappel valide créé le plus récemment", () => {
    const interactions = [
      interaction({
        id: "old",
        type: "rappel",
        plannedAt: "2026-11-28T09:00:00.000Z",
        createdAt: "2026-11-27T08:00:00.000Z",
      }),
      interaction({
        id: "invalid",
        type: "rappel",
        plannedAt: "date-invalide",
        createdAt: "2026-11-27T10:00:00.000Z",
      }),
      interaction({
        id: "new",
        type: "rappel",
        plannedAt: "2026-11-29T09:00:00.000Z",
        createdAt: "2026-11-27T09:00:00.000Z",
      }),
    ];

    expect(getLatestReminderFromInteractions(interactions)?.id).toBe("new");
  });

  it.each([
    [undefined, "Premier contact à effectuer"],
    ["nrp", "Dernier appel : NRP"],
    ["messagerie", "Dernier appel : messagerie"],
    ["a_repondu", "Qualification à poursuivre"],
  ] as const)(
    "affiche le bon contexte en qualification pour %s",
    (outcome, expected) => {
      const interactions = outcome
        ? [interaction({ communicationStatus: outcome })]
        : [];
      expect(getCallContextLabel(lead({ interactions }))).toBe(expected);
    },
  );

  it.each([
    [undefined, "Rappel planifié"],
    ["nrp", "Rappel après NRP"],
    ["messagerie", "Rappel après messagerie"],
    ["a_repondu", "Rappel demandé"],
  ] as const)(
    "affiche le bon contexte pour un rappel daté après %s",
    (outcome, expected) => {
      const interactions = [
        ...(outcome
          ? [interaction({ communicationStatus: outcome })]
          : []),
        interaction({
          id: "reminder",
          type: "rappel",
          plannedAt: "2026-11-29T09:00:00.000Z",
          createdAt: "2026-11-27T09:00:00.000Z",
        }),
      ];
      expect(
        getCallContextLabel(
          lead({ leadStatus: "a_recontacter", interactions }),
        ),
      ).toBe(expected);
    },
  );

  it("demande de planifier un rappel quand les données historiques sont incomplètes", () => {
    expect(
      getCallContextLabel(lead({ leadStatus: "a_recontacter" })),
    ).toBe("Rappel à planifier");
  });

  it("ne conserve un rappel actif que dans la colonne à recontacter", () => {
    const interactions = [
      interaction({
        type: "rappel",
        plannedAt: "2026-11-29T09:00:00.000Z",
      }),
    ];

    expect(
      mergeLeadInteractions(
        lead({ leadStatus: "devis_envoyé" }),
        interactions,
      ).reminderAt,
    ).toBeUndefined();
    expect(
      mergeLeadInteractions(
        lead({ leadStatus: "a_recontacter" }),
        interactions,
      ).reminderAt,
    ).toBe("2026-11-29T09:00:00.000Z");
  });

  it("normalise les variantes accentuées des rendez-vous découverte", () => {
    const value = lead({
      customFields: { appointment_type: "RDV Découverte" },
    });
    expect(getAppointmentType(value)).toBe("rdv_decouverte");
    expect(getAppointmentContextLabel(value)).toBe("RDV découverte");
  });

  it("ignore un champ générique et utilise le premier type de RDV reconnu", () => {
    const value = lead({
      customFields: {
        appointment_type: "commercial",
        next_action: "RDV closing",
      },
    });
    expect(getAppointmentType(value)).toBe("rdv_closing");
  });

  it("ignore les rendez-vous terminés ou annulés en français et en anglais", () => {
    const interactions = [
      interaction({
        id: "completed",
        type: "rdv_closing",
        plannedAt: "2026-11-28T09:00:00.000Z",
        communicationStatus: "completed",
      }),
      interaction({
        id: "cancelled",
        type: "rdv_découverte",
        plannedAt: "2026-11-29T09:00:00.000Z",
        communicationStatus: "annulé",
      }),
    ];
    expect(getLatestAppointmentFromInteractions(interactions)).toBeUndefined();
  });
});
