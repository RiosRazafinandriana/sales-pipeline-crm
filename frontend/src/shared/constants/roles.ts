export const ROLES = {
  admin: "admin",
  client: "client",
  commercial: "commercial",
} as const;

export type AppRole = (typeof ROLES)[keyof typeof ROLES];
