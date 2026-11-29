import { describe, expect, it } from "vitest";
import {
  canTransitionAppointmentStatus,
  getAvailableAppointmentStatusActions,
  isTerminalAppointmentStatus,
  moveAgendaCursor,
  type AgendaViewMode,
} from "./appointmentLifecycle";

const futureAppointment = {
  status: "planned" as const,
  startAt: "2026-12-10T09:00:00.000Z",
  endAt: "2026-12-10T10:00:00.000Z",
};

function localDateKey(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

describe("appointmentLifecycle", () => {
  it("interdit toute transition depuis un statut terminal", () => {
    for (const status of ["completed", "no_show", "cancelled"] as const) {
      expect(isTerminalAppointmentStatus(status)).toBe(true);
      expect(canTransitionAppointmentStatus(status, "planned")).toBe(false);
      expect(
        getAvailableAppointmentStatusActions(
          { ...futureAppointment, status },
          new Date("2026-12-11T09:00:00.000Z"),
        ),
      ).toEqual([]);
    }
  });

  it("propose confirmation et annulation avant le rendez-vous", () => {
    expect(
      getAvailableAppointmentStatusActions(
        futureAppointment,
        new Date("2026-12-09T09:00:00.000Z"),
      ),
    ).toEqual(["confirmed", "cancelled"]);
  });

  it("propose effectué après le début et non honoré après la fin", () => {
    expect(
      getAvailableAppointmentStatusActions(
        futureAppointment,
        new Date("2026-12-10T09:30:00.000Z"),
      ),
    ).toEqual(["confirmed", "completed", "cancelled"]);
    expect(
      getAvailableAppointmentStatusActions(
        futureAppointment,
        new Date("2026-12-10T10:30:00.000Z"),
      ),
    ).toEqual(["completed", "no_show", "cancelled"]);
  });

  it.each([
    ["day", "2026-01-16"],
    ["week", "2026-01-22"],
    ["month", "2026-02-15"],
    ["year", "2027-01-15"],
    ["planning", "2026-02-14"],
  ] as const)("avance correctement la vue %s", (view, expected) => {
    expect(
      localDateKey(
        moveAgendaCursor(new Date(2026, 0, 15), view as AgendaViewMode, 1),
      ),
    ).toBe(expected);
  });

  it("conserve un jour valide lors d'un changement de mois", () => {
    expect(
      localDateKey(moveAgendaCursor(new Date(2026, 0, 31), "month", 1)),
    ).toBe("2026-02-28");
  });
});
