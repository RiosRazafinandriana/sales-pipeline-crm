import apiClient from "@/shared/api/apiClient";

export type CallRecording = {
  id: string;
  interactionId: string | null;
  durationSeconds: number;
  mimeType: string | null;
  expiresAt: string;
  createdAt: string;
  playbackUrl: string;
};

export async function createCallRecordingSession(leadId: string): Promise<string> {
  const { data } = await apiClient.post<{ success: boolean; data: { id: string } }>(
    "/api/commercial/call-recordings/sessions",
    { leadId },
  );
  return data.data.id;
}

export async function uploadCallRecording(
  sessionId: string,
  file: Blob,
  durationSeconds: number,
): Promise<void> {
  const form = new FormData();
  form.append("file", file, `appel-${sessionId}.webm`);
  form.append("durationSeconds", String(durationSeconds));
  await apiClient.post(`/api/commercial/call-recordings/${sessionId}/file`, form);
}

export async function attachCallRecording(
  sessionId: string,
  interactionId?: string,
): Promise<void> {
  await apiClient.patch(
    `/api/commercial/call-recordings/${sessionId}/interaction`,
    interactionId ? { interactionId } : {},
  );
}

export async function getLeadCallRecordings(leadId: string): Promise<CallRecording[]> {
  const { data } = await apiClient.get<{ success: boolean; data: CallRecording[] }>(
    `/api/commercial/call-recordings/leads/${leadId}`,
  );
  return data.data;
}
