import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ExternalLink,
  MapPin,
  RefreshCw,
  UserRoundX,
  Video,
  X,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { useProject } from "@/app/providers/useProject";
import {
  useAppointments,
  useSetAppointmentStatus,
  useUpdateAppointment,
} from "@/features/appointments/api/appointment.queries";
import type {
  Appointment,
  AppointmentStatus,
  AppointmentType,
} from "@/features/appointments/model/appointment.types";
import styles from "./AgendaPage.module.css";

type ViewMode = "day" | "week";

const TYPE_LABELS: Record<AppointmentType, string> = {
  rdv_decouverte: "Découverte",
  rdv: "Commercial",
  rdv_closing: "Closing",
};

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function startOfWeek(date: Date) {
  const value = startOfDay(date);
  const offset = (value.getDay() + 6) % 7;
  value.setDate(value.getDate() - offset);
  return value;
}

function addDays(date: Date, days: number) {
  const value = new Date(date);
  value.setDate(value.getDate() + days);
  return value;
}

function toLocalInput(value: string) {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function statusLabel(status: AppointmentStatus) {
  return {
    planned: "Planifié",
    confirmed: "Confirmé",
    completed: "Effectué",
    cancelled: "Annulé",
    no_show: "Non honoré",
  }[status];
}

export default function AgendaPage() {
  const { currentProject } = useProject();
  const [cursor, setCursor] = useState(startOfDay(new Date()));
  const [view, setView] = useState<ViewMode>("week");
  const [selected, setSelected] = useState<Appointment | null>(null);
  const rangeStart = view === "week" ? startOfWeek(cursor) : startOfDay(cursor);
  const rangeEnd = addDays(rangeStart, view === "week" ? 7 : 1);
  const appointmentsQuery = useAppointments(
    currentProject?.id,
    rangeStart.toISOString(),
    rangeEnd.toISOString(),
  );
  const updateAppointment = useUpdateAppointment(currentProject?.id ?? "");
  const setStatus = useSetAppointmentStatus(currentProject?.id ?? "");
  const days = Array.from({ length: view === "week" ? 7 : 1 }, (_, index) =>
    addDays(rangeStart, index),
  );
  const appointments = appointmentsQuery.data ?? [];
  const activeCount = appointments.filter((item) =>
    ["planned", "confirmed"].includes(item.status),
  ).length;

  const changeStatus = async (status: AppointmentStatus) => {
    if (!selected) return;
    const updated = await setStatus.mutateAsync({
      id: selected.id,
      version: selected.version,
      status,
    });
    setSelected(updated);
  };

  const saveSchedule = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected) return;
    const form = new FormData(event.currentTarget);
    const startAt = new Date(String(form.get("startAt"))).toISOString();
    const endAt = new Date(String(form.get("endAt"))).toISOString();
    const updated = await updateAppointment.mutateAsync({
      id: selected.id,
      values: {
        version: selected.version,
        appointmentType: selected.appointmentType,
        title: String(form.get("title")),
        description: String(form.get("description") || ""),
        startAt,
        endAt,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        location: String(form.get("location") || ""),
        meetingUrl: selected.meetingUrl ?? undefined,
      },
    });
    setSelected(updated);
  };

  return (
    <section className={styles.page}>
      <header className={styles.hero}>
        <div>
          <span className={styles.eyebrow}>Agenda commercial</span>
          <h1>Le prochain échange, au bon moment.</h1>
          <p>
            {currentProject?.name ?? "Projet actif"} · {activeCount} rendez-vous
            à venir sur la période
          </p>
        </div>
        <div className={styles.heroMetric}>
          <CalendarDays size={19} />
          <strong>{activeCount}</strong>
          <span>à préparer</span>
        </div>
      </header>

      <div className={styles.toolbar}>
        <div className={styles.periodControls}>
          <button
            type="button"
            onClick={() =>
              setCursor(addDays(cursor, view === "week" ? -7 : -1))
            }
          >
            <ArrowLeft size={16} />
          </button>
          <button
            type="button"
            onClick={() => setCursor(startOfDay(new Date()))}
          >
            Aujourd’hui
          </button>
          <button
            type="button"
            onClick={() => setCursor(addDays(cursor, view === "week" ? 7 : 1))}
          >
            <ArrowRight size={16} />
          </button>
          <strong>
            {new Intl.DateTimeFormat("fr-FR", {
              month: "long",
              year: "numeric",
            }).format(cursor)}
          </strong>
        </div>
        <div className={styles.viewSwitch}>
          <button
            type="button"
            data-active={view === "day"}
            onClick={() => setView("day")}
          >
            Jour
          </button>
          <button
            type="button"
            data-active={view === "week"}
            onClick={() => setView("week")}
          >
            Semaine
          </button>
          <button
            type="button"
            onClick={() => void appointmentsQuery.refetch()}
            aria-label="Actualiser"
          >
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {appointmentsQuery.isLoading ? (
        <div className={styles.emptyState}>
          <RefreshCw className={styles.spin} /> Chargement de l’agenda…
        </div>
      ) : appointmentsQuery.isError ? (
        <div className={styles.emptyState}>
          L’agenda n’a pas pu être chargé.
        </div>
      ) : (
        <div className={styles.calendar} data-view={view}>
          {days.map((day) => {
            const dayItems = appointments.filter(
              (item) =>
                startOfDay(new Date(item.startAt)).getTime() ===
                startOfDay(day).getTime(),
            );
            const isToday =
              startOfDay(day).getTime() === startOfDay(new Date()).getTime();
            return (
              <section
                key={day.toISOString()}
                className={styles.dayColumn}
                data-today={isToday}
              >
                <header>
                  <span>
                    {new Intl.DateTimeFormat("fr-FR", {
                      weekday: "short",
                    }).format(day)}
                  </span>
                  <strong>{day.getDate()}</strong>
                  <small>{dayItems.length} RDV</small>
                </header>
                <div className={styles.dayBody}>
                  {dayItems.length === 0 && (
                    <span className={styles.freeSlot}>Disponible</span>
                  )}
                  {dayItems.map((appointment) => (
                    <button
                      type="button"
                      key={appointment.id}
                      className={styles.eventCard}
                      data-type={appointment.appointmentType}
                      data-inactive={[
                        "cancelled",
                        "completed",
                        "no_show",
                      ].includes(appointment.status)}
                      onClick={() => setSelected(appointment)}
                    >
                      <span className={styles.eventTime}>
                        {formatTime(appointment.startAt)} ·{" "}
                        {formatTime(appointment.endAt)}
                      </span>
                      <strong>
                        {appointment.lead?.name ?? appointment.title}
                      </strong>
                      <span>{TYPE_LABELS[appointment.appointmentType]}</span>
                      <small>
                        {statusLabel(appointment.status)}
                        {appointment.location
                          ? ` · ${appointment.location}`
                          : ""}
                      </small>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {selected && (
        <div className={styles.drawerLayer}>
          <button
            className={styles.drawerBackdrop}
            type="button"
            onClick={() => setSelected(null)}
            aria-label="Fermer"
          />
          <aside className={styles.drawer}>
            <header>
              <div>
                <span>{TYPE_LABELS[selected.appointmentType]}</span>
                <h2>{selected.lead?.name ?? selected.title}</h2>
              </div>
              <button type="button" onClick={() => setSelected(null)}>
                <X size={18} />
              </button>
            </header>
            <div className={styles.statusLine} data-status={selected.status}>
              <span>{statusLabel(selected.status)}</span>
              <small>
                {selected.syncStatus === "synced"
                  ? "Synchronisé avec Google"
                  : selected.syncStatus === "error"
                    ? "Enregistré localement · erreur Google"
                    : "Agenda Monetiq Flow"}
              </small>
            </div>
            <form className={styles.editForm} onSubmit={saveSchedule}>
              <label>
                Titre
                <input name="title" defaultValue={selected.title} required />
              </label>
              <div>
                <label>
                  Début
                  <input
                    name="startAt"
                    type="datetime-local"
                    defaultValue={toLocalInput(selected.startAt)}
                    required
                  />
                </label>
                <label>
                  Fin
                  <input
                    name="endAt"
                    type="datetime-local"
                    defaultValue={toLocalInput(selected.endAt)}
                    required
                  />
                </label>
              </div>
              <label>
                Lieu
                <input name="location" defaultValue={selected.location ?? ""} />
              </label>
              <label>
                Objectif
                <textarea
                  name="description"
                  defaultValue={selected.description ?? ""}
                  rows={4}
                />
              </label>
              <button
                className={styles.saveButton}
                type="submit"
                disabled={updateAppointment.isPending}
              >
                <Clock3 size={15} />
                {updateAppointment.isPending
                  ? "Enregistrement…"
                  : "Enregistrer les changements"}
              </button>
            </form>
            <div className={styles.quickActions}>
              <button
                type="button"
                onClick={() => void changeStatus("completed")}
              >
                <CheckCircle2 size={15} /> Effectué
              </button>
              <button
                type="button"
                onClick={() => void changeStatus("no_show")}
              >
                <UserRoundX size={15} /> No-show
              </button>
              <button
                type="button"
                onClick={() => void changeStatus("cancelled")}
              >
                <XCircle size={15} /> Annuler
              </button>
            </div>
            {(selected.meetingUrl || selected.externalHtmlLink) && (
              <div className={styles.externalLinks}>
                {selected.meetingUrl && (
                  <a
                    href={selected.meetingUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Video size={15} /> Rejoindre la visioconférence
                  </a>
                )}
                {selected.externalHtmlLink && (
                  <a
                    href={selected.externalHtmlLink}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink size={15} /> Ouvrir dans Google Calendar
                  </a>
                )}
              </div>
            )}
            {selected.location && (
              <p className={styles.location}>
                <MapPin size={14} /> {selected.location}
              </p>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
