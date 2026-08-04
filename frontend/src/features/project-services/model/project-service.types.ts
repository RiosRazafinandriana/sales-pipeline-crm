export type ProjectService = {
  id: string;
  projectId: string;
  name: string;
  description: string;
  unitPriceHt: number;
  currency: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProjectServiceInput = Pick<ProjectService, "name" | "description" | "unitPriceHt" | "currency" | "isActive">;
