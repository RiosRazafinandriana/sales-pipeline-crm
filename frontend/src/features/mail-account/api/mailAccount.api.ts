import { isAxiosError } from "axios";
import apiClient from "@/shared/api/apiClient";

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
};

export type MailAccount =
  | {
      connected: false;
      status: "disconnected";
      calendarConnected: boolean;
    }
  | {
      connected: false;
      status: "reconnect_required";
      provider: "GMAIL";
      email: string;
      connectedAt: string;
      lastVerifiedAt: string | null;
      verificationError: string | null;
      calendarConnected: boolean;
    }
  | {
      connected: true;
      status: "connected";
      provider: "GMAIL";
      email: string;
      connectedAt: string;
      lastVerifiedAt: string | null;
      verificationError: string | null;
      calendarConnected: boolean;
    };

export type MailAccountUsage =
  | "general"
  | "quotes"
  | "follow_ups"
  | "calendar";

export type ConnectedMailAccount = {
  id: string;
  connected: boolean;
  status: "connected" | "reconnect_required";
  provider: "GMAIL" | "OUTLOOK";
  email: string;
  connectedAt: string;
  lastVerifiedAt: string | null;
  verificationError: string | null;
  calendarConnected: boolean;
  usages: MailAccountUsage[];
  scope?: "personal" | "project";
};

export type MailAccountsConfiguration = {
  accounts: ConnectedMailAccount[];
  assignments: Record<MailAccountUsage, string | null>;
  projectAssignments?: Record<MailAccountUsage, string | null>;
  assignmentSources?: Record<MailAccountUsage, "personal" | "project" | null>;
};

export type ProjectMailAccountsConfiguration = MailAccountsConfiguration & {
  projectId: string;
};

export type SendMailPayload = {
  usage?: Exclude<MailAccountUsage, "calendar">;
  projectId?: string;
  to: string;
  subject: string;
  body: string;
  htmlBody?: string;
  qualifiedLeadId?: string;
  attachments?: File[];
};

export type SendMailResult = {
  messageId: string;
  accepted: string[];
  rejected: string[];
  interactionRecorded: boolean;
};

export async function getMailAccount(projectId?: string): Promise<MailAccount> {
  const { data } = await apiClient.get<ApiEnvelope<MailAccount>>(
    "/api/commercial/mail/account",
    { params: projectId ? { projectId } : undefined },
  );

  return data.data;
}

export async function getMailAccounts(projectId?: string): Promise<MailAccountsConfiguration> {
  const { data } = await apiClient.get<ApiEnvelope<MailAccountsConfiguration>>(
    "/api/commercial/mail/accounts",
    { params: projectId ? { projectId } : undefined },
  );
  return data.data;
}

export async function getGoogleAuthorizationUrl(): Promise<string> {
  const { data } = await apiClient.get<
    ApiEnvelope<{ authorizationUrl: string }>
  >("/api/commercial/mail/accounts/google/authorize");

  return data.data.authorizationUrl;
}

export async function getProjectMailAccounts(
  projectId: string,
): Promise<ProjectMailAccountsConfiguration> {
  const { data } = await apiClient.get<
    ApiEnvelope<ProjectMailAccountsConfiguration>
  >(`/api/projects/${projectId}/mail/accounts`);
  return data.data;
}

export async function getProjectGoogleAuthorizationUrl(
  projectId: string,
): Promise<string> {
  const { data } = await apiClient.get<
    ApiEnvelope<{ authorizationUrl: string }>
  >(`/api/projects/${projectId}/mail/accounts/google/authorize`);
  return data.data.authorizationUrl;
}

export async function assignProjectMailAccountUsage(input: {
  projectId: string;
  accountId: string;
  usage: MailAccountUsage;
}): Promise<ProjectMailAccountsConfiguration> {
  const { projectId, ...payload } = input;
  const { data } = await apiClient.patch<
    ApiEnvelope<ProjectMailAccountsConfiguration>
  >(`/api/projects/${projectId}/mail/accounts/usage`, payload);
  return data.data;
}

export async function unassignProjectMailAccountUsage(input: {
  projectId: string;
  usage: MailAccountUsage;
}): Promise<ProjectMailAccountsConfiguration> {
  const { projectId, usage } = input;
  const { data } = await apiClient.delete<
    ApiEnvelope<ProjectMailAccountsConfiguration>
  >(`/api/projects/${projectId}/mail/accounts/usage`, { data: { usage } });
  return data.data;
}

export async function disconnectMailAccount(accountId: string): Promise<void> {
  await apiClient.delete(`/api/commercial/mail/accounts/${accountId}`);
}

export async function assignMailAccountUsage(input: {
  accountId: string;
  usage: MailAccountUsage;
}): Promise<MailAccountsConfiguration> {
  const { data } = await apiClient.patch<ApiEnvelope<MailAccountsConfiguration>>(
    "/api/commercial/mail/accounts/usage",
    input,
  );
  return data.data;
}

export async function unassignMailAccountUsage(
  usage: MailAccountUsage,
): Promise<MailAccountsConfiguration> {
  const { data } = await apiClient.delete<
    ApiEnvelope<MailAccountsConfiguration>
  >("/api/commercial/mail/accounts/usage", { data: { usage } });
  return data.data;
}

export async function sendMail(
  payload: SendMailPayload,
): Promise<SendMailResult> {
  const formData = new FormData();
  formData.append("to", payload.to);
  formData.append("subject", payload.subject);
  formData.append("body", payload.body);
  if (payload.usage) {
    formData.append("usage", payload.usage);
  }
  if (payload.projectId) {
    formData.append("projectId", payload.projectId);
  }
  if (payload.htmlBody) {
    formData.append("htmlBody", payload.htmlBody);
  }

  if (payload.qualifiedLeadId) {
    formData.append("qualifiedLeadId", payload.qualifiedLeadId);
  }

  payload.attachments?.forEach((file) => {
    formData.append("attachments", file, file.name);
  });

  const { data } = await apiClient.postForm<ApiEnvelope<SendMailResult>>(
    "/api/commercial/mail/send",
    formData,
  );

  return data.data;
}

export function getMailApiErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (isAxiosError<{ error?: string; message?: string }>(error)) {
    return (
      error.response?.data?.error ??
      error.response?.data?.message ??
      error.message ??
      fallback
    );
  }

  return error instanceof Error ? error.message : fallback;
}
