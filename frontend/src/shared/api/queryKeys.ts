export const queryKeys = {
  tenants: {
    all: ["tenants"] as const,
    current: ["tenants", "current"] as const,
    detail: (tenantId: string) => ["tenants", tenantId] as const,
  },

  users: {
    all: (tenantId: string) => ["tenants", tenantId, "users"] as const,
    list: (tenantId: string) => ["tenants", tenantId, "users", "list"] as const,
    detail: (tenantId: string, userId: string) =>
      ["tenants", tenantId, "users", userId] as const,
  },

  leads: {
    all: (tenantId: string) => ["tenants", tenantId, "leads"] as const,
    list: (tenantId: string, filters?: unknown) =>
      filters
        ? (["tenants", tenantId, "leads", "list", filters] as const)
        : (["tenants", tenantId, "leads", "list"] as const),
    detail: (tenantId: string, leadId: string) =>
      ["tenants", tenantId, "leads", leadId] as const,
  },

  quotes: {
    all: (tenantId: string) => ["tenants", tenantId, "quotes"] as const,
    list: (tenantId: string) => ["tenants", tenantId, "quotes", "list"] as const,
    detail: (tenantId: string, quoteId: string) =>
      ["tenants", tenantId, "quotes", quoteId] as const,
  },

  automations: {
    all: (tenantId: string) => ["tenants", tenantId, "automations"] as const,
    logs: (tenantId: string, range?: string) =>
      range
        ? (["tenants", tenantId, "automations", "logs", range] as const)
        : (["tenants", tenantId, "automations", "logs"] as const),
  },

  activities: {
    all: (tenantId: string) => ["tenants", tenantId, "activities"] as const,
    list: (tenantId: string) =>
      ["tenants", tenantId, "activities", "list"] as const,
  },

  stats: {
    dashboard: (tenantId: string) =>
      ["tenants", tenantId, "dashboard", "stats"] as const,
    pipeline: (tenantId: string) =>
      ["tenants", tenantId, "dashboard", "pipeline"] as const,
  },
};
