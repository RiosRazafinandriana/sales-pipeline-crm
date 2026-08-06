import apiClient from "@/shared/api/apiClient";
import type {
  Appointment,
  AppointmentStatus,
  CreateAppointmentInput,
  UpdateAppointmentInput,
} from "../model/appointment.types";

type Envelope<T> = { success: boolean; data: T };

export async function createAppointment(
  input: CreateAppointmentInput,
): Promise<Appointment> {
  const { data } = await apiClient.post<Envelope<Appointment>>(
    "/api/commercial/appointments",
    input,
  );
  return data.data;
}

export async function updateAppointment(
  id: string,
  input: UpdateAppointmentInput,
): Promise<Appointment> {
  const { data } = await apiClient.patch<Envelope<Appointment>>(
    `/api/commercial/appointments/${id}`,
    input,
  );
  return data.data;
}

export async function listAppointments(
  projectId: string,
  from: string,
  to: string,
): Promise<Appointment[]> {
  const { data } = await apiClient.get<Envelope<Appointment[]>>(
    "/api/commercial/appointments",
    { params: { projectId, from, to } },
  );
  return data.data;
}

export async function setAppointmentStatus(
  id: string,
  version: number,
  status: AppointmentStatus,
  note?: string,
): Promise<Appointment> {
  const { data } = await apiClient.patch<Envelope<Appointment>>(
    `/api/commercial/appointments/${id}/status`,
    { version, status, note },
  );
  return data.data;
}
