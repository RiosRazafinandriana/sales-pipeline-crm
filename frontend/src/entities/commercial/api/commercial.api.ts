import { isAxiosError } from "axios";
import apiClient from "@/shared/api/apiClient";
import type {
  Commercial,
  CreateCommercialInput,
  UpdateCommercialInput,
} from "../model/commercial.types";

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
};

const url = "/api/client/commerciaux";

export async function getCommercials(): Promise<Commercial[]> {
  const { data } = await apiClient.get<ApiEnvelope<Commercial[]>>(url);

  return data.data;
}

export async function createCommercial(
  input: CreateCommercialInput,
): Promise<Commercial> {
  const { data } = await apiClient.post<ApiEnvelope<Commercial>>(url, input);

  return data.data;
}

export async function updateCommercial(
  id: string,
  input: UpdateCommercialInput,
): Promise<Commercial> {
  const { data } = await apiClient.patch<ApiEnvelope<Commercial>>(
    `${url}/${id}`,
    input,
  );

  return data.data;
}

export async function resetCommercialPassword(
  id: string,
  password: string,
): Promise<void> {
  await apiClient.patch(`${url}/${id}/password`, { password });
}

export async function setCommercialStatus(
  id: string,
  isActive: boolean,
): Promise<Commercial> {
  const { data } = await apiClient.patch<ApiEnvelope<Commercial>>(
    `${url}/${id}/status`,
    { isActive },
  );

  return data.data;
}

export async function deleteCommercial(id: string): Promise<void> {
  await apiClient.delete(`${url}/${id}`);
}

export function getCommercialApiErrorMessage(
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
