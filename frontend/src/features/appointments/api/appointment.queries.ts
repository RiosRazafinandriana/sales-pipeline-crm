import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import {
  createAppointment,
  listAppointments,
  setAppointmentStatus,
  updateAppointment,
} from "./appointment.api";
import type {
  AppointmentStatus,
  CreateAppointmentInput,
  UpdateAppointmentInput,
} from "../model/appointment.types";

export function useAppointments(
  projectId: string | undefined,
  from: string,
  to: string,
) {
  return useQuery({
    queryKey: queryKeys.appointments.range(projectId ?? "", from, to),
    queryFn: () => listAppointments(projectId as string, from, to),
    enabled: Boolean(projectId),
    staleTime: 30_000,
  });
}

export function useUpdateAppointment(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; values: UpdateAppointmentInput }) =>
      updateAppointment(input.id, input.values),
    onSuccess: (appointment) => {
      void client.invalidateQueries({
        queryKey: queryKeys.appointments.all(projectId),
      });
      void client.invalidateQueries({
        queryKey: queryKeys.interactions.byLead(appointment.qualifiedLeadId),
      });
    },
  });
}

export function useCreateAppointment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateAppointmentInput) => createAppointment(input),
    onSuccess: (appointment) => {
      void client.invalidateQueries({
        queryKey: queryKeys.appointments.all(appointment.projectId),
      });
      void client.invalidateQueries({
        queryKey: queryKeys.interactions.byLead(appointment.qualifiedLeadId),
      });
    },
  });
}

export function useSetAppointmentStatus(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      id: string;
      version: number;
      status: AppointmentStatus;
      note?: string;
    }) =>
      setAppointmentStatus(input.id, input.version, input.status, input.note),
    onSuccess: (appointment) => {
      void client.invalidateQueries({
        queryKey: queryKeys.appointments.all(projectId),
      });
      void client.invalidateQueries({
        queryKey: queryKeys.interactions.byLead(appointment.qualifiedLeadId),
      });
    },
  });
}
