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
