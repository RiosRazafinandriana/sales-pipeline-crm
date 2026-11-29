import type { Appointment, AppointmentStatus } from "./appointment.types";

export type AgendaViewMode = "day" | "week" | "month" | "year" | "planning";

const TERMINAL_STATUSES = new Set<AppointmentStatus>([
  "completed",
  "cancelled",
  "no_show",
]);

const STATUS_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  planned: ["confirmed", "completed", "no_show", "cancelled"],
  confirmed: ["completed", "no_show", "cancelled"],
  completed: [],
  cancelled: [],
  no_show: [],
};

export function isTerminalAppointmentStatus(
  status: AppointmentStatus,
): boolean {
  return TERMINAL_STATUSES.has(status);
}

export function canTransitionAppointmentStatus(
  current: AppointmentStatus,
  target: AppointmentStatus,
): boolean {
  return STATUS_TRANSITIONS[current].includes(target);
}

export function getAvailableAppointmentStatusActions(
  appointment: Pick<Appointment, "status" | "startAt" | "endAt">,
  now = new Date(),
): AppointmentStatus[] {
  if (isTerminalAppointmentStatus(appointment.status)) return [];

  const actions: AppointmentStatus[] = [];
  const nowTime = now.getTime();
  const startTime = new Date(appointment.startAt).getTime();
  const endTime = new Date(appointment.endAt).getTime();

  if (appointment.status === "planned" && nowTime < endTime) {
    actions.push("confirmed");
  }
  if (nowTime >= startTime) actions.push("completed");
  if (nowTime >= endTime) actions.push("no_show");
  actions.push("cancelled");

  return actions.filter((target) =>
    canTransitionAppointmentStatus(appointment.status, target),
  );
}

function addMonthsSafely(date: Date, months: number): Date {
  const value = new Date(date);
  const originalDay = value.getDate();
  value.setDate(1);
  value.setMonth(value.getMonth() + months);
  const lastDay = new Date(
    value.getFullYear(),
    value.getMonth() + 1,
    0,
  ).getDate();
  value.setDate(Math.min(originalDay, lastDay));
  return value;
}

function addYearsSafely(date: Date, years: number): Date {
  const value = new Date(date);
  const originalMonth = value.getMonth();
  value.setFullYear(value.getFullYear() + years);
  if (value.getMonth() !== originalMonth) value.setDate(0);
  return value;
}

export function moveAgendaCursor(
  cursor: Date,
  view: AgendaViewMode,
  direction: -1 | 1,
): Date {
  switch (view) {
    case "day":
      return new Date(
        cursor.getFullYear(),
        cursor.getMonth(),
        cursor.getDate() + direction,
      );
    case "week":
      return new Date(
        cursor.getFullYear(),
        cursor.getMonth(),
        cursor.getDate() + direction * 7,
      );
    case "month":
      return addMonthsSafely(cursor, direction);
    case "year":
      return addYearsSafely(cursor, direction);
    case "planning":
      return new Date(
        cursor.getFullYear(),
        cursor.getMonth(),
        cursor.getDate() + direction * 30,
      );
  }
}
