export type AdminProjectStatus = "active" | "archived";
export type AdminProjectCallingMode = "fake_softphone" | "browser_recording";
export type AdminProjectCustomFieldType =
  "text" | "number" | "boolean" | "date";

export type AdminProjectCustomFieldInput = {
  key: string;
  label: string;
  type: AdminProjectCustomFieldType;
  required: true;
};

export type AdminProjectCustomField = {
  key: string;
  label: string;
  type: AdminProjectCustomFieldType | null;
  required: boolean;
  position: number;
  hasValues: boolean;
};

export type AdminProjectCustomFieldUpdateInput = {
  key: string;
  label: string;
  type: AdminProjectCustomFieldType | null;
  required: true;
};

export type AdminProject = {
  id: string;
  name: string;
  slug: string;
  status: AdminProjectStatus;
  callingMode: AdminProjectCallingMode;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  account: { id: string; name: string; isActive: boolean };
  commercialCount: number;
};

export type AdminProjectDetail = AdminProject & {
  assignedCommercials: { id: string; name: string; isActive: boolean }[];
  customFields: AdminProjectCustomField[];
};

export type AdminProjectCommercialOption = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  assigned: boolean;
};

export type AdminProjectCommercials = {
  projectId: string;
  projectName: string;
  commercials: AdminProjectCommercialOption[];
};

export type CreateAdminProjectInput = {
  accountId: string;
  name: string;
  slug: string;
  callingMode: AdminProjectCallingMode;
  customFields: AdminProjectCustomFieldInput[];
};

export type AdminProjectOptions = {
  accounts: { id: string; name: string }[];
};

export type UpdateAdminProjectInput = Partial<{
  name: string;
  callingMode: AdminProjectCallingMode;
  customFields: AdminProjectCustomFieldUpdateInput[];
}>;

export type ProjectArchiveImpact = {
  projectId: string;
  projectName: string;
  status: AdminProjectStatus;
  counts: {
    assignedCommercials: number;
    qualifiedLeads: number;
    quotes: number;
    appointments: number;
    pendingFollowUps: number;
  };
  warnings: string[];
};
