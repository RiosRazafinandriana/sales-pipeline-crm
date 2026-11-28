export const queryKeys = {
  adminProjects: {
    all: ["admin-projects"] as const,
    list: ["admin-projects", "list"] as const,
    options: ["admin-projects", "options"] as const,
    detail: (id: string) => ["admin-projects", id] as const,
    commercials: (id: string) =>
      ["admin-projects", id, "commercials"] as const,
    archiveImpact: (id: string) =>
      ["admin-projects", id, "archive-impact"] as const,
  },

  adminUsers: {
    all: ["admin-users"] as const,
    list: ["admin-users", "list"] as const,
    detail: (id: string) => ["admin-users", id] as const,
  },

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

  // Consultation d'un devis par son lien public : hors périmètre projet.
  publicQuotes: {
    detail: (token: string) => ["public-quote", token] as const,
  },

  projectServices: {
    list: (projectId: string) => ["projects", projectId, "services"] as const,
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
