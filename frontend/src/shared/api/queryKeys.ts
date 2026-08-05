export const queryKeys = {
  projects: {
    all: ["projects"] as const,
    current: ["projects", "current"] as const,
    detail: (projectId: string) => ["projects", projectId] as const,
  },

  users: {
    all: (projectId: string) => ["projects", projectId, "users"] as const,
    list: (projectId: string) =>
      ["projects", projectId, "users", "list"] as const,
    detail: (projectId: string, userId: string) =>
      ["projects", projectId, "users", userId] as const,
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

  quotes: {
    all: (projectId: string) => ["projects", projectId, "quotes"] as const,
    template: (projectId: string) =>
      ["projects", projectId, "quotes", "template"] as const,
    list: (projectId: string) =>
      ["projects", projectId, "quotes", "list"] as const,
    detail: (projectId: string, quoteId: string) =>
      ["projects", projectId, "quotes", quoteId] as const,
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
  },

  stats: {
    dashboard: (projectId: string) =>
      ["projects", projectId, "dashboard", "stats"] as const,
    pipeline: (projectId: string) =>
      ["projects", projectId, "dashboard", "pipeline"] as const,
  },
};
