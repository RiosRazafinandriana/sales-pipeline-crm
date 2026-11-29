import { describe, expect, it } from "vitest";
import type { FollowUpTask } from "@/features/follow-ups/model/follow-up.types";
import type { QuoteAttachment } from "@/features/quotes/model/quote.types";
import type {
  CommercialLead,
  LeadInteraction,
  LeadStatus,
} from "./commercialDashboard.types";
import { buildPipelineCardMeta } from "./commercialPipelineMeta";

const NOW = new Date("2026-11-29T13:00:00.000Z").getTime();

function interaction(
  overrides: Partial<LeadInteraction> = {},
): LeadInteraction {
  return {
    id: "interaction-1",
    type: "changement_statut",
    authorType: "commercial",
    createdAt: "2026-11-29T11:00:00.000Z",
    ...overrides,
  };
}

function quote(overrides: Partial<QuoteAttachment> = {}): QuoteAttachment {
  return {
    id: "quote-1",
    number: "DEV-001",
    status: "brouillon",
    currency: "EUR",
    documentUrl: "/quote.pdf",
    fileName: "quote.pdf",
    createdAt: "2026-11-29T10:00:00.000Z",
    ...overrides,
  };
}

function lead(
  leadStatus: LeadStatus,
  overrides: Partial<CommercialLead> = {},
): CommercialLead {
  return {
    id: "lead-1",
    version: 1,
    leadStatus,
    company: "Prospect test",
    createdAt: "2026-11-29T12:48:00.000Z",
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

function followUp(overrides: Partial<FollowUpTask> = {}): FollowUpTask {
  return {
    id: "follow-up-1",
    projectId: "project-1",
    quoteId: "quote-1",
    quoteNumber: "DEV-001",
    leadId: "lead-1",
    leadName: "Prospect test",
    leadEmail: "prospect@example.com",
    stepLabel: "Relance J+3",
    delayDays: 3,
    scheduledAt: "2026-11-29T14:00:00.000Z",
    status: "pending_approval",
    sentAt: null,
    skippedAt: null,
    skipReason: null,
    lastError: null,
    attemptCount: 0,
    ...overrides,
  };
}

describe("commercialPipelineMeta", () => {
  it("affiche l’ancienneté réelle d’un nouveau lead", () => {
    expect(buildPipelineCardMeta(lead("nouveau"), [], NOW)).toEqual({
      label: "Reçu il y a 12 min",
      kind: "relative",
    });
  });

  it("privilégie un vrai rendez-vous en qualification", () => {
    const meta = buildPipelineCardMeta(
      lead("en_qualification", {
        appointmentAt: "2026-11-29T14:00:00.000Z",
        interactions: [
          interaction({ content: "nouveau - en_qualification" }),
        ],
      }),
      [],
      NOW,
    );

    expect(meta.kind).toBe("deadline");
    expect(meta.label).toContain("RDV aujourd’hui");
  });

  it("affiche la prise en charge en qualification sans rendez-vous", () => {
    expect(
      buildPipelineCardMeta(
        lead("en_qualification", {
          interactions: [
            interaction({ content: "nouveau - en_qualification" }),
          ],
        }),
        [],
        NOW,
      ),
    ).toEqual({ label: "Pris en charge il y a 2 h", kind: "relative" });
  });

  it("affiche la création réelle du devis à préparer", () => {
    expect(
      buildPipelineCardMeta(
        lead("devis_a_envoyer", { quote: quote() }),
        [],
        NOW,
      ),
    ).toEqual({ label: "Devis créé il y a 3 h", kind: "relative" });
  });

  it("n’affiche une échéance de rappel que si elle existe", () => {
    expect(
      buildPipelineCardMeta(lead("a_recontacter"), [], NOW),
    ).toEqual({ label: "Rappel à planifier", kind: "state" });

    const planned = buildPipelineCardMeta(
      lead("a_recontacter", {
        reminderAt: "2026-11-29T14:00:00.000Z",
      }),
      [],
      NOW,
    );
    expect(planned.kind).toBe("deadline");
    expect(planned.label).toContain("Rappel aujourd’hui");
  });

  it("utilise la date réelle d’envoi du devis", () => {
    expect(
      buildPipelineCardMeta(
        lead("devis_envoyé", {
          quote: quote({ sentAt: "2026-11-29T09:00:00.000Z" }),
        }),
        [],
        NOW,
      ),
    ).toEqual({ label: "Envoyé il y a 4 h", kind: "relative" });
  });

  it("retombe sur l’historique pour un ancien devis sans sentAt", () => {
    expect(
      buildPipelineCardMeta(
        lead("devis_envoyé", {
          quote: quote(),
          interactions: [
            interaction({ content: "devis_a_envoyer - devis_envoyé" }),
          ],
        }),
        [],
        NOW,
      ),
    ).toEqual({ label: "Envoyé il y a 2 h", kind: "relative" });
  });

  it("utilise la date de la réponse au devis", () => {
    expect(
      buildPipelineCardMeta(
        lead("a_repondu", {
          interactions: [
            interaction({
              type: "reponse_devis",
              createdAt: "2026-11-29T12:00:00.000Z",
            }),
          ],
        }),
        [],
        NOW,
      ),
    ).toEqual({ label: "Réponse reçue il y a 1 h", kind: "relative" });
  });

  it("distingue une vraie relance, un cycle terminé et l’absence de relance", () => {
    const pending = buildPipelineCardMeta(
      lead("a_relancer", { quote: quote() }),
      [followUp()],
      NOW,
    );
    expect(pending.kind).toBe("deadline");
    expect(pending.label).toContain("Relance à valider aujourd’hui");

    expect(
      buildPipelineCardMeta(
        lead("a_relancer", { quote: quote() }),
        [followUp({ status: "sent", sentAt: "2026-11-29T12:00:00.000Z" })],
        NOW,
      ),
    ).toEqual({ label: "Cycle de relance terminé", kind: "state" });

    expect(buildPipelineCardMeta(lead("a_relancer"), [], NOW)).toEqual({
      label: "Aucune relance planifiée",
      kind: "state",
    });
  });

  it.each([
    ["acquis", "a_repondu - acquis", "Acquis il y a 2 h"],
    ["perdu", "a_relancer - perdu", "Perdu il y a 2 h"],
  ] as const)(
    "date factuellement la clôture %s",
    (status, transition, expectedLabel) => {
      expect(
        buildPipelineCardMeta(
          lead(status, {
            interactions: [interaction({ content: transition })],
          }),
          [],
          NOW,
        ),
      ).toEqual({ label: expectedLabel, kind: "relative" });
    },
  );
});
