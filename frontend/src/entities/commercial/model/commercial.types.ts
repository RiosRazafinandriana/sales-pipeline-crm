export type CommercialProjectRef = {
  id: string;
  name: string;
  status: string;
};

export type Commercial = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  projects: CommercialProjectRef[];
};

export type CreateCommercialInput = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  projectIds: string[];
};

export type UpdateCommercialInput = Partial<
  Pick<CreateCommercialInput, "firstName" | "lastName" | "email" | "projectIds">
>;

export function commercialFullName(commercial: Commercial): string {
  return `${commercial.firstName} ${commercial.lastName}`.trim();
}
