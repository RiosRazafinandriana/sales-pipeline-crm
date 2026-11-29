import { describe, expect, it } from "vitest";
import type { CommercialLead } from "./commercialDashboard.types";
import { buildCommercialAction } from "./commercialActionEngine";
import { createPipelineFallbackAction } from "./commercialActionPresentation";
import { formatRelativeDate } from "./commercialPipelineMeta";
import { ACTION_FILTERS } from "./commercialDashboard.constants";
import { buildSystemBadges } from "./commercialBadgeEngine";
import {
  CommercialLeadAction,
  getAvailableCommercialLeadActions,
  supportsCommercialLeadAction,
} from "./commercialActionRegistry";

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
  it("formate l’ancienneté de réception d’un lead", () => {
    const now = new Date("2026-11-29T13:00:00.000Z").getTime();

    expect(formatRelativeDate("Reçu", "2026-11-29T12:59:30.000Z", now)).toBe(
      "Reçu à l’instant",
    );
    expect(formatRelativeDate("Reçu", "2026-11-29T12:48:00.000Z", now)).toBe(
      "Reçu il y a 12 min",
    );
    expect(formatRelativeDate("Reçu", "2026-11-29T10:00:00.000Z", now)).toBe(
      "Reçu il y a 3 h",
    );
    expect(formatRelativeDate("Reçu", "2026-11-27T13:00:00.000Z", now)).toBe(
      "Reçu il y a 2 jours",
    );
    expect(
      formatRelativeDate(
        "Reçu",
        "date-invalide",
        now,
        "Date de réception inconnue",
      ),
    ).toBe("Date de réception inconnue");
  });

  it("n’invente plus d’heure lorsqu’aucune échéance réelle n’existe", () => {
    expect(
      buildCommercialAction(lead({ leadStatus: "nouveau" }))?.deadlineLabel,
    ).toBe("À traiter aujourd’hui");
    expect(
      buildCommercialAction(lead({ leadStatus: "a_repondu" }))?.deadlineLabel,
    ).toBe("À traiter maintenant");
    expect(
      buildCommercialAction(lead({ leadStatus: "devis_envoyé" }))
        ?.deadlineLabel,
    ).toBe("À planifier");
  });

  it("recommande uniquement la prise en charge pour un nouveau lead", () => {
    const action = buildCommercialAction(
      lead({
        leadStatus: "nouveau",
        phone: "",
        appointmentAt: "2026-11-30T09:00:00.000Z",
        customFields: { appointment_type: "rdv_decouverte" },
      }),
    );

    expect(action?.primaryKind).toBe("take-lead");
    expect(action?.primaryLabel).toBe("Prendre en charge");
  });

  it("interdit les actions de rendez-vous pour un nouveau lead", () => {
    const newLead = lead({ leadStatus: "nouveau" });

    expect(
      supportsCommercialLeadAction(
        CommercialLeadAction.PlanAppointment,
        newLead,
      ),
    ).toBe(false);
    expect(
      supportsCommercialLeadAction(
        CommercialLeadAction.EditAppointment,
        newLead,
      ),
    ).toBe(false);
  });

  it("autorise la planification d'un rendez-vous après la prise en charge", () => {
    expect(
      supportsCommercialLeadAction(
        CommercialLeadAction.PlanAppointment,
        lead({ leadStatus: "en_qualification" }),
      ),
    ).toBe(true);
  });

  it("interdit la planification d'un rendez-vous pour un lead perdu", () => {
    expect(
      supportsCommercialLeadAction(
        CommercialLeadAction.PlanAppointment,
        lead({ leadStatus: "perdu" }),
      ),
    ).toBe(false);
  });

  it("retire la planification du menu d'une carte perdue", () => {
    const action = createPipelineFallbackAction(lead({ leadStatus: "perdu" }));

    expect(action.primaryLabel).toBe("Voir l’historique");
    expect(action.primaryKind).toBe("view-history");
    expect(action.secondaryActions).toEqual([]);
  });

  it("conserve la planification du menu d'une carte acquise", () => {
    const action = createPipelineFallbackAction(lead({ leadStatus: "acquis" }));

    expect(action.primaryLabel).toBe("Voir l’historique");
    expect(action.primaryKind).toBe("view-history");
    expect(action.secondaryActions).toEqual(["Planifier RDV"]);
  });

  it("présente un premier contact au lieu d'un rappel planifié en qualification", () => {
    const action = buildCommercialAction(lead());
    expect(action?.statusLabel).toBe("APPEL");
    expect(action?.contextLabel).toBe("Premier contact à effectuer");
  });

  it("conserve l'action de la colonne et affiche le rendez-vous en badge", () => {
    const value = lead({
      interactions: [
        {
          id: "appointment-1",
          type: "rdv_decouverte",
          authorType: "commercial",
          plannedAt: "2026-12-02T09:00:00.000Z",
          communicationStatus: "planifié",
          createdAt: "2026-11-29T09:00:00.000Z",
        },
      ],
      appointmentAt: "2026-12-02T09:00:00.000Z",
    });

    expect(buildCommercialAction(value)?.primaryKind).toBe("call");
    expect(buildSystemBadges(value)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "system-rdv-discovery",
          label: expect.stringContaining("Découverte"),
        }),
      ]),
    );
  });

  it("n'affiche pas de badge pour un rendez-vous terminé", () => {
    const value = lead({
      interactions: [
        {
          id: "appointment-1",
          type: "rdv",
          authorType: "commercial",
          plannedAt: "2026-11-28T09:00:00.000Z",
          communicationStatus: "completed",
          createdAt: "2026-11-27T09:00:00.000Z",
        },
      ],
      customFields: { appointment_type: "rdv" },
    });

    expect(
      buildSystemBadges(value).some((badge) => badge.id.startsWith("system-rdv")),
    ).toBe(false);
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

  it.each([
    ["nouveau", [CommercialLeadAction.Call, CommercialLeadAction.SendMessage]],
    ["en_qualification", [CommercialLeadAction.SendMessage]],
    ["a_recontacter", [
      CommercialLeadAction.SendMessage,
      CommercialLeadAction.PlanReminder,
    ]],
    ["devis_a_envoyer", [CommercialLeadAction.SendMessage]],
    ["devis_envoyé", [CommercialLeadAction.SendMessage]],
    ["a_repondu", [CommercialLeadAction.SendMessage]],
    ["a_relancer", []],
    ["acquis", []],
    ["perdu", []],
  ] as const)(
    "limite les autres actions de la colonne %s",
    (leadStatus, expectedActions) => {
      expect(
        getAvailableCommercialLeadActions(lead({ leadStatus })).map(
          (action) => action.id,
        ),
      ).toEqual(expectedActions);
    },
  );

  it("propose de reporter un rappel existant", () => {
    expect(
      getAvailableCommercialLeadActions(
        lead({
          leadStatus: "a_recontacter",
          reminderAt: "2026-12-01T09:00:00.000Z",
        }),
      ).map((action) => action.id),
    ).toEqual([
      CommercialLeadAction.SendMessage,
      CommercialLeadAction.RescheduleReminder,
    ]);
  });

  it("conserve uniquement les utilitaires de devis explicitement autorisés", () => {
    const quote = {
      id: "quote-1",
      number: "DEV-001",
      status: "brouillon",
      currency: "EUR",
      documentUrl: "/quote.pdf",
      fileName: "quote.pdf",
      createdAt: "2026-11-27T08:00:00.000Z",
    };

    expect(
      getAvailableCommercialLeadActions(
        lead({ leadStatus: "devis_a_envoyer", quote }),
      ).map((action) => action.id),
    ).toEqual([
      CommercialLeadAction.SendMessage,
      CommercialLeadAction.DownloadQuote,
    ]);
    expect(
      getAvailableCommercialLeadActions(
        lead({ leadStatus: "a_relancer", quote }),
      ).map((action) => action.id),
    ).toEqual([CommercialLeadAction.MarkLost]);
    expect(
      getAvailableCommercialLeadActions(
        lead({ leadStatus: "devis_envoyé", quote }),
      ).map((action) => action.id),
    ).toEqual([
      CommercialLeadAction.SendMessage,
      CommercialLeadAction.MoveToRelance,
    ]);
  });
});
