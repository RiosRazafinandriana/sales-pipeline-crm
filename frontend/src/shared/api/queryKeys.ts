export const queryKeys = {
  projects: {
    all: ["projects"] as const,
    current: ["projects", "current"] as const,
    detail: (projectId: string) => ["projects", projectId] as const,
  },

  // Périmètre compte et non projet : un commercial peut être affecté à
  // plusieurs projets, ou à aucun.
  commercials: {
    all: ["commercials"] as const,
    list: ["commercials", "list"] as const,
  },

  leads: {
    all: (projectId: string) => ["projects", projectId, "leads"] as const,
    list: (projectId: string, filters?: unknown) =>
      filters
        ? (["projects", projectId, "leads", "list", filters] as const)
        : (["projects", projectId, "leads", "list"] as const),
    dashboard: (projectId: string, filters?: unknown) =>
      filters
        ? ([
            "projects",
            projectId,
            "qualified-leads",
            "dashboard",
            filters,
          ] as const)
        : (["projects", projectId, "qualified-leads", "dashboard"] as const),
    detail: (projectId: string, leadId: string) =>
      ["projects", projectId, "leads", leadId] as const,
  },

  interactions: {
    byLead: (leadId: string) =>
      ["commercial", "lead-interactions", leadId] as const,
  },

  quotes: {
    all: (projectId: string) => ["projects", projectId, "quotes"] as const,
    template: (projectId: string) =>
      ["projects", projectId, "quotes", "template"] as const,
    list: (projectId: string) =>
      ["projects", projectId, "quotes", "list"] as const,
    detail: (projectId: string, quoteId: string) =>
      ["projects", projectId, "quotes", quoteId] as const,
  },

  // Consultation et signature d'un devis par son lien public : hors périmètre
  // projet, le signataire n'ayant pas de compte.
  publicQuotes: {
    detail: (token: string) => ["public-quote", token] as const,
    signature: (token: string) => ["public-quote", token, "signature"] as const,
  },

  projectServices: {
    list: (projectId: string) => ["projects", projectId, "services"] as const,
  },

  automations: {
    all: (projectId: string) => ["projects", projectId, "automations"] as const,
    list: (projectId: string) =>
      ["projects", projectId, "automations", "list"] as const,
    detail: (projectId: string, automationId: string, day?: string) =>
      day
        ? (["projects", projectId, "automations", automationId, day] as const)
        : (["projects", projectId, "automations", automationId] as const),
    logs: (projectId: string, range?: string) =>
      range
        ? (["projects", projectId, "automations", "logs", range] as const)
        : (["projects", projectId, "automations", "logs"] as const),
    summary: (projectId: string, range?: string) =>
      range
        ? (["projects", projectId, "automations", "summary", range] as const)
        : (["projects", projectId, "automations", "summary"] as const),
  },

  activities: {
    all: (projectId: string) => ["projects", projectId, "activities"] as const,
    list: (projectId: string) =>
      ["projects", projectId, "activities", "list"] as const,
  },

  mailAccount: {
    current: ["mail-account", "current"] as const,
    list: ["mail-account", "list"] as const,
    effective: (projectId: string) =>
      ["projects", projectId, "mail-accounts", "effective"] as const,
    effectiveCurrent: (projectId: string) =>
      ["projects", projectId, "mail-account", "effective"] as const,
    project: (projectId: string) =>
      ["projects", projectId, "mail-account", "shared"] as const,
  },

  mailTemplates: {
    detail: (projectId: string, kind: "quote" | "followup") =>
      ["projects", projectId, "mail-templates", kind] as const,
  },

  followUps: {
    policy: (projectId: string) =>
      ["projects", projectId, "follow-ups", "policy"] as const,
    list: (projectId: string) =>
      ["projects", projectId, "follow-ups", "list"] as const,
  },

  appointments: {
    all: (projectId: string) => ["projects", projectId, "appointments"] as const,
    range: (projectId: string, from: string, to: string) =>
      ["projects", projectId, "appointments", from, to] as const,
  },

  stats: {
    dashboard: (projectId: string) =>
      ["projects", projectId, "dashboard", "stats"] as const,
    pipeline: (projectId: string) =>
      ["projects", projectId, "dashboard", "pipeline"] as const,
  },
};
