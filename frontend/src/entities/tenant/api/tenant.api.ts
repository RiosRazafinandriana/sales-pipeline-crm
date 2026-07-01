import type { Tenant } from "../model/tenant.types";

const TENANTS: Tenant[] = [
  {
    id: "celebrations",
    initial: "C",
    name: "Celebrations Voyages",
    detail: "Domaine client",
  },
  {
    id: "elegances",
    initial: "L",
    name: "Les Elegances",
    detail: "Domaine client",
  },
];

export async function getTenants(): Promise<Tenant[]> {
  return TENANTS;
}

export async function getCurrentTenant(): Promise<Tenant | null> {
  return TENANTS[0] ?? null;
}
