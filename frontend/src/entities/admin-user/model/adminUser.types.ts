export type AdminUserRole = "client" | "commercial";

export type AdminUser = {
  id: string;
  email: string;
  role: AdminUserRole;
  displayName: string;
  isActive: boolean;
  createdAt: string;
  account: { id: string; name: string } | null;
};

export type AdminUserDetail = AdminUser & {
  contactName?: string;
  firstName?: string;
  lastName?: string;
  availableProjects: { id: string; name: string; status: string }[];
  projectIds: string[];
};

export type UpdateAdminUserInput = Partial<{
  email: string;
  accountName: string;
  contactName: string;
  firstName: string;
  lastName: string;
  accountId: string;
}>;

export type CreateAdminClientInput = {
  email: string;
  password: string;
  accountName: string;
  contactName: string;
};

export type CreateAdminCommercialInput = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  accountId: string;
};
