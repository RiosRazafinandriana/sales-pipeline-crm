import type { Commercial } from "@/entities/commercial/model/commercial.types";

export type StatusFilter = "all" | "active" | "inactive";
export type SortOrder = "name-asc" | "name-desc" | "recent" | "oldest";

// Valeur sentinelle du filtre « commerciaux sans aucun projet ». Un id de
// projet étant un UUID, la collision est impossible.
export const NO_PROJECT = "none";

export type CommercialFilters = {
  search: string;
  status: StatusFilter;
  projectId: string;
  sort: SortOrder;
};

export const defaultFilters: CommercialFilters = {
  search: "",
  status: "all",
  projectId: "all",
  sort: "name-asc",
};

export function hasActiveFilters(filters: CommercialFilters): boolean {
  return (
    filters.search.trim() !== "" ||
    filters.status !== "all" ||
    filters.projectId !== "all"
  );
}

// Recherche insensible à la casse et aux accents : « Benoit » doit trouver
// « Benoît ».
function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function matchesSearch(commercial: Commercial, search: string): boolean {
  const term = normalize(search.trim());
  if (!term) return true;

  return [
    commercial.firstName,
    commercial.lastName,
    `${commercial.firstName} ${commercial.lastName}`,
    commercial.email,
  ].some((field) => normalize(field).includes(term));
}

function matchesProject(commercial: Commercial, projectId: string): boolean {
  if (projectId === "all") return true;
  if (projectId === NO_PROJECT) return commercial.projects.length === 0;

  return commercial.projects.some((project) => project.id === projectId);
}

function compare(sort: SortOrder) {
  return (left: Commercial, right: Commercial): number => {
    switch (sort) {
      case "name-desc":
        return fullName(right).localeCompare(fullName(left), "fr");
      case "recent":
        return right.createdAt.localeCompare(left.createdAt);
      case "oldest":
        return left.createdAt.localeCompare(right.createdAt);
      default:
        return fullName(left).localeCompare(fullName(right), "fr");
    }
  };
}

function fullName(commercial: Commercial): string {
  return `${commercial.lastName} ${commercial.firstName}`;
}

/**
 * Filtrage et tri côté client : la liste d'un compte se compte en dizaines,
 * pas en milliers. À revoir côté serveur au-delà d'environ 500 commerciaux.
 */
export function applyFilters(
  commercials: Commercial[],
  filters: CommercialFilters,
): Commercial[] {
  return commercials
    .filter(
      (commercial) =>
        matchesSearch(commercial, filters.search) &&
        matchesProject(commercial, filters.projectId) &&
        (filters.status === "all" ||
          commercial.isActive === (filters.status === "active")),
    )
    .sort(compare(filters.sort));
}
