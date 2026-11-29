import { describe, expect, it, vi } from "vitest";
import {
  executeCommercialLeadAction,
  type CommercialActionExecutionContext,
} from "./commercialActionExecutor";
import { CommercialLeadAction } from "./commercialActionRegistry";
import type {
  CommercialAction,
  CommercialLead,
} from "./commercialDashboard.types";

function lead(
  leadStatus: CommercialLead["leadStatus"] = "nouveau",
): CommercialLead {
  return {
    id: "lead-1",
    version: 1,
    leadStatus,
    company: "Prospect test",
    createdAt: "2026-11-29T08:00:00.000Z",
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
  };
}

const action: CommercialAction = {
  id: "lead-1-take-lead",
  leadId: "lead-1",
  category: "other",
  bucket: "today",
  tone: "info",
  statusLabel: "NOUVEAU",
  contextLabel: "Lead à prendre en charge",
  reason: "Lead reçu et pas encore qualifié",
  deadlineLabel: "Aujourd’hui",
  primaryLabel: "Prendre en charge",
  primaryKind: "take-lead",
  secondaryActions: ["Appeler", "Envoyer un message"],
  priorityRank: 35,
};

function context(
  currentLead: CommercialLead,
): CommercialActionExecutionContext {
  return {
    lead: currentLead,
    action,
    openCall: vi.fn(),
    openDialog: vi.fn(),
    openMessage: vi.fn(),
    openQuoteCreation: vi.fn(),
    openQuoteEdition: vi.fn(),
    downloadQuote: vi.fn(),
    updateStatus: vi.fn().mockResolvedValue(undefined),
    openDetails: vi.fn(),
    showToast: vi.fn(),
  };
}

describe("executeCommercialLeadAction", () => {
  it("qualifie un nouveau lead avant d'ouvrir l'appel", async () => {
    const executionContext = context(lead());

    await executeCommercialLeadAction(
      CommercialLeadAction.Call,
      executionContext,
    );

    expect(executionContext.updateStatus).toHaveBeenCalledWith(
      executionContext.lead,
      "en_qualification",
      false,
    );
    expect(executionContext.openCall).toHaveBeenCalledWith(
      expect.objectContaining({ leadStatus: "en_qualification" }),
      action,
    );
    expect(
      vi.mocked(executionContext.updateStatus).mock.invocationCallOrder[0],
    ).toBeLessThan(
      vi.mocked(executionContext.openCall).mock.invocationCallOrder[0],
    );
  });

  it("qualifie un nouveau lead avant d'ouvrir la rédaction du message", async () => {
    const executionContext = context(lead());

    await executeCommercialLeadAction(
      CommercialLeadAction.SendMessage,
      executionContext,
    );

    expect(executionContext.updateStatus).toHaveBeenCalledOnce();
    expect(executionContext.openMessage).toHaveBeenCalledWith(
      expect.objectContaining({ leadStatus: "en_qualification" }),
    );
  });

  it("ne rejoue pas la transition pour un lead déjà en qualification", async () => {
    const executionContext = context(lead("en_qualification"));

    await executeCommercialLeadAction(
      CommercialLeadAction.Call,
      executionContext,
    );

    expect(executionContext.updateStatus).not.toHaveBeenCalled();
    expect(executionContext.openCall).toHaveBeenCalledOnce();
  });

  it("n'ouvre pas l'action lorsque la qualification échoue", async () => {
    const executionContext = context(lead());
    vi.mocked(executionContext.updateStatus).mockRejectedValue(
      new Error("transition impossible"),
    );

    await expect(
      executeCommercialLeadAction(
        CommercialLeadAction.Call,
        executionContext,
      ),
    ).rejects.toThrow("transition impossible");

    expect(executionContext.openCall).not.toHaveBeenCalled();
  });

  it("ne qualifie pas un lead lors d'une action passive", async () => {
    const executionContext = context(lead());

    await executeCommercialLeadAction(
      CommercialLeadAction.OpenDetails,
      executionContext,
    );

    expect(executionContext.updateStatus).not.toHaveBeenCalled();
    expect(executionContext.openDetails).toHaveBeenCalledWith(
      executionContext.lead,
    );
  });
});
