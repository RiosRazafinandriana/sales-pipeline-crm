import apiClient from "@/shared/api/apiClient";
import type {
  FollowUpPolicy,
  FollowUpStatus,
  FollowUpTask,
  SaveFollowUpPolicyInput,
  SendFollowUpInput,
} from "../model/follow-up.types";

type Envelope<T> = { success: boolean; data: T };

export async function getFollowUpPolicy(projectId: string) {
  const { data } = await apiClient.get<Envelope<FollowUpPolicy>>(
    `/api/commercial/projects/${projectId}/follow-ups/policy`,
  );
  return data.data;
}

export async function saveFollowUpPolicy(
  projectId: string,
  input: SaveFollowUpPolicyInput,
) {
  const { data } = await apiClient.put<Envelope<FollowUpPolicy>>(
    `/api/commercial/projects/${projectId}/follow-ups/policy`,
    input,
  );
  return data.data;
}

export async function getFollowUps(
  projectId: string,
  status?: FollowUpStatus,
) {
  const { data } = await apiClient.get<Envelope<FollowUpTask[]>>(
    "/api/commercial/follow-ups",
    { params: { projectId, ...(status ? { status } : {}) } },
  );
  return data.data;
}

export async function sendFollowUp(id: string, input: SendFollowUpInput) {
  const formData = new FormData();
  formData.append("subject", input.subject);
  formData.append("body", input.body);
  if (input.htmlBody) formData.append("htmlBody", input.htmlBody);
  input.attachments.forEach((file) =>
    formData.append("attachments", file, file.name),
  );
  const { data } = await apiClient.postForm<Envelope<{ messageId: string }>>(
    `/api/commercial/follow-ups/${id}/send`,
    formData,
  );
  return data.data;
}

export async function postponeFollowUp(id: string, scheduledAt: string) {
  await apiClient.patch(`/api/commercial/follow-ups/${id}/postpone`, {
    scheduledAt,
  });
}

export async function skipFollowUp(id: string, reason: string) {
  await apiClient.patch(`/api/commercial/follow-ups/${id}/skip`, { reason });
}
