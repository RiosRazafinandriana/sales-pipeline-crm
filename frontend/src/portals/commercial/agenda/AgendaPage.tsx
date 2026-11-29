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
import { isAxiosError } from "axios";
import { useMemo, useState } from "react";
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
import {
  getAvailableAppointmentStatusActions,
  isTerminalAppointmentStatus,
  moveAgendaCursor,
  type AgendaViewMode,
} from "@/features/appointments/model/appointmentLifecycle";
import styles from "./AgendaPage.module.css";

type AppointmentDraft = {
  title: string;
  startAt: string;
  endAt: string;
  location: string;
  description: string;
};

type AgendaFeedback = {
  tone: "success" | "error";
  message: string;
};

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

function addMonths(date: Date, months: number) {
  const value = new Date(date);
  value.setMonth(value.getMonth() + months);
  return value;
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function startOfYear(date: Date) {
  return new Date(date.getFullYear(), 0, 1);
}

function endOfYear(date: Date) {
  return new Date(date.getFullYear(), 11, 31, 23, 59, 59, 999);
}

function getMonthGrid(date: Date) {
  const first = startOfMonth(date);
  const gridStart = new Date(first);
  const offset = (gridStart.getDay() + 6) % 7;
  gridStart.setDate(gridStart.getDate() - offset);
  return Array.from({ length: 42 }, (_, index) => addDays(gridStart, index));
}

function getPlanningGroups(date: Date, items: Appointment[]) {
  const horizon = addDays(date, 30);
  const groups = new Map<string, Appointment[]>();
  items
    .filter((appointment) => new Date(appointment.startAt) >= date)
    .filter((appointment) => new Date(appointment.startAt) <= horizon)
    .sort((a, b) => +new Date(a.startAt) - +new Date(b.startAt))
    .forEach((appointment) => {
      const key = startOfDay(new Date(appointment.startAt)).toISOString();
      const bucket = groups.get(key) ?? [];
      bucket.push(appointment);
      groups.set(key, bucket);
    });
  return [...groups.entries()].map(([day, list]) => ({
    day,
    list,
  }));
}

function toLocalInput(value: string) {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function createAppointmentDraft(appointment: Appointment): AppointmentDraft {
  return {
    title: appointment.title,
    startAt: toLocalInput(appointment.startAt),
    endAt: toLocalInput(appointment.endAt),
    location: appointment.location ?? "",
    description: appointment.description ?? "",
  };
}

function appointmentDraftChanged(
  appointment: Appointment,
  draft: AppointmentDraft,
): boolean {
  const initial = createAppointmentDraft(appointment);
  return (Object.keys(initial) as Array<keyof AppointmentDraft>).some(
    (key) => initial[key] !== draft[key],
  );
}

function getAppointmentErrorMessage(error: unknown): string {
  if (
    isAxiosError<{
      error?: string;
      message?: string | string[];
    }>(error)
  ) {
    const responseMessage = error.response?.data?.message;
    const message = Array.isArray(responseMessage)
      ? responseMessage.join(" ")
      : (responseMessage ?? error.response?.data?.error);
    if (error.response?.status === 409) {
      return `${message ?? "Le rendez-vous a été modifié ailleurs."} Actualisez l’agenda avant de réessayer.`;
    }
    if (message) return message;
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return "L’action sur le rendez-vous n’a pas pu être enregistrée.";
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
  const [view, setView] = useState<AgendaViewMode>("week");
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [draft, setDraft] = useState<AppointmentDraft | null>(null);
  const [feedback, setFeedback] = useState<AgendaFeedback | null>(null);
  const [cancellationOpen, setCancellationOpen] = useState(false);
  const [cancellationNote, setCancellationNote] = useState("");
  const rangeStart =
    view === "week"
      ? startOfWeek(cursor)
      : view === "month"
        ? startOfMonth(cursor)
        : view === "year"
          ? startOfYear(cursor)
          : startOfDay(cursor);
  const rangeEnd =
    view === "week"
      ? addDays(rangeStart, 7)
      : view === "month"
        ? addMonths(startOfMonth(cursor), 1)
        : view === "year"
          ? endOfYear(cursor)
          : view === "planning"
            ? addDays(rangeStart, 30)
            : addDays(rangeStart, 1);
  const appointmentsQuery = useAppointments(
    currentProject?.id,
    rangeStart.toISOString(),
    rangeEnd.toISOString(),
  );
  const updateAppointment = useUpdateAppointment(currentProject?.id ?? "");
  const setStatus = useSetAppointmentStatus(currentProject?.id ?? "");
  const appointments = appointmentsQuery.data ?? [];
  const monthGrid = view === "month" ? getMonthGrid(cursor) : [];
  const planningGroups =
    view === "planning" ? getPlanningGroups(rangeStart, appointments) : [];
  const activeCount = appointments.filter((item) =>
    ["planned", "confirmed"].includes(item.status),
  ).length;
  const planningCount = planningGroups.reduce(
    (count, group) => count + group.list.length,
    0,
  );

  const statusActions = useMemo(
    () => (selected ? getAvailableAppointmentStatusActions(selected) : []),
    [selected],
  );
  const appointmentIsTerminal = selected
    ? isTerminalAppointmentStatus(selected.status)
    : false;
  const draftChanged = Boolean(
    selected && draft && appointmentDraftChanged(selected, draft),
  );
  const mutationPending = updateAppointment.isPending || setStatus.isPending;

  const openAppointment = (appointment: Appointment) => {
    setSelected(appointment);
    setDraft(createAppointmentDraft(appointment));
    setCancellationOpen(false);
    setCancellationNote("");
    setFeedback(null);
  };

  const closeAppointment = () => {
    if (mutationPending) return;
    setSelected(null);
    setDraft(null);
    setCancellationOpen(false);
    setCancellationNote("");
  };

  const changeStatus = async (status: AppointmentStatus, note?: string) => {
    if (!selected) return;
    setFeedback(null);
    try {
      const updated = await setStatus.mutateAsync({
        id: selected.id,
        version: selected.version,
        status,
        note: note?.trim() || undefined,
      });
      setCancellationOpen(false);
      setCancellationNote("");
      if (isTerminalAppointmentStatus(updated.status)) {
        setSelected(null);
        setDraft(null);
      } else {
        setSelected(updated);
        setDraft(createAppointmentDraft(updated));
      }
      setFeedback({
        tone: "success",
        message:
          status === "confirmed"
            ? "Le rendez-vous est confirmé."
            : status === "completed"
              ? "Le rendez-vous est marqué comme effectué."
              : status === "no_show"
                ? "Le rendez-vous est marqué comme non honoré."
                : "Le rendez-vous a été annulé.",
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        message: getAppointmentErrorMessage(error),
      });
    }
  };

  const saveSchedule = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected || !draft || !draftChanged || appointmentIsTerminal) return;
    setFeedback(null);
    try {
      const updated = await updateAppointment.mutateAsync({
        id: selected.id,
        values: {
          version: selected.version,
          appointmentType: selected.appointmentType,
          title: draft.title,
          description: draft.description,
          startAt: new Date(draft.startAt).toISOString(),
          endAt: new Date(draft.endAt).toISOString(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
          location: draft.location,
          meetingUrl: selected.meetingUrl ?? undefined,
        },
      });
      setSelected(updated);
      setDraft(createAppointmentDraft(updated));
      setFeedback({
        tone: "success",
        message: "Les modifications du rendez-vous ont été enregistrées.",
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        message: getAppointmentErrorMessage(error),
      });
    }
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
            onClick={() => setCursor(moveAgendaCursor(cursor, view, -1))}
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
            onClick={() => setCursor(moveAgendaCursor(cursor, view, 1))}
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
            data-active={view === "month"}
            onClick={() => setView("month")}
          >
            Mois
          </button>
          <button
            type="button"
            data-active={view === "year"}
            onClick={() => setView("year")}
          >
            Année
          </button>
          <button
            type="button"
            data-active={view === "planning"}
            onClick={() => setView("planning")}
          >
            Planning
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
      ) : view === "planning" ? (
        <div className={styles.planningView}>
          <div className={styles.planningHeader}>
            <strong>{planningCount} rendez-vous à venir</strong>
            <span>Vue chronologique sur 30 jours</span>
          </div>
          {planningGroups.length === 0 ? (
            <div className={styles.emptyState}>Aucun rendez-vous planifié.</div>
          ) : (
            planningGroups.map((group) => {
              const day = new Date(group.day);
              return (
                <section key={group.day} className={styles.planningDay}>
                  <header>
                    <strong>
                      {new Intl.DateTimeFormat("fr-FR", {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                      }).format(day)}
                    </strong>
                    <small>{group.list.length} rendez-vous</small>
                  </header>
                  <div className={styles.planningList}>
                    {group.list.map((appointment) => (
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
                        onClick={() => openAppointment(appointment)}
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
            })
          )}
        </div>
      ) : view === "year" ? (
        <div className={styles.yearView}>
          {Array.from({ length: 12 }, (_, index) => {
            const monthDate = new Date(cursor.getFullYear(), index, 1);
            const monthItems = appointments.filter(
              (item) => new Date(item.startAt).getMonth() === index,
            );
            return (
              <section
                key={monthDate.toISOString()}
                className={styles.monthTile}
              >
                <header>
                  <strong>
                    {new Intl.DateTimeFormat("fr-FR", {
                      month: "long",
                    }).format(monthDate)}
                  </strong>
                  <small>{monthItems.length} RDV</small>
                </header>
                <div className={styles.monthTileBody}>
                  {monthItems.slice(0, 4).map((appointment) => (
                    <button
                      key={appointment.id}
                      type="button"
                      className={styles.yearItem}
                      onClick={() => openAppointment(appointment)}
                    >
                      <span>{formatTime(appointment.startAt)}</span>
                      <strong>
                        {appointment.lead?.name ?? appointment.title}
                      </strong>
                    </button>
                  ))}
                  {monthItems.length > 4 && (
                    <small>+ {monthItems.length - 4} autres</small>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : view === "month" ? (
        <div className={styles.monthView}>
          <div className={styles.weekdayRow}>
            {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
          <div className={styles.monthGrid}>
            {monthGrid.map((day) => {
              const dayItems = appointments.filter(
                (item) =>
                  startOfDay(new Date(item.startAt)).getTime() ===
                  startOfDay(day).getTime(),
              );
              const isToday =
                startOfDay(day).getTime() === startOfDay(new Date()).getTime();
              const inMonth = day.getMonth() === cursor.getMonth();
              return (
                <section
                  key={day.toISOString()}
                  className={styles.monthCell}
                  data-today={isToday}
                  data-in-month={inMonth}
                >
                  <header>
                    <strong>{day.getDate()}</strong>
                    <small>{dayItems.length}</small>
                  </header>
                  <div className={styles.monthCellBody}>
                    {dayItems.slice(0, 3).map((appointment) => (
                      <button
                        key={appointment.id}
                        type="button"
                        className={styles.monthEvent}
                        data-type={appointment.appointmentType}
                        onClick={() => openAppointment(appointment)}
                      >
                        {formatTime(appointment.startAt)}{" "}
                        {appointment.lead?.name ?? appointment.title}
                      </button>
                    ))}
                    {dayItems.length > 3 && (
                      <small>+ {dayItems.length - 3}</small>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <div className={styles.calendar} data-view={view}>
          {Array.from({ length: view === "week" ? 7 : 1 }, (_, index) =>
            addDays(rangeStart, index),
          ).map((day) => {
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
                      onClick={() => openAppointment(appointment)}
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
      {selected && draft && (
        <div className={styles.drawerLayer}>
          <button
            className={styles.drawerBackdrop}
            type="button"
            onClick={closeAppointment}
            aria-label="Fermer"
            disabled={mutationPending}
          />
          <aside className={styles.drawer}>
            <header>
              <div>
                <span>{TYPE_LABELS[selected.appointmentType]}</span>
                <h2>{selected.lead?.name ?? selected.title}</h2>
              </div>
              <button
                type="button"
                onClick={closeAppointment}
                disabled={mutationPending}
              >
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
                <input
                  name="title"
                  value={draft.title}
                  onChange={(event) =>
                    setDraft((current) =>
                      current
                        ? { ...current, title: event.target.value }
                        : current,
                    )
                  }
                  disabled={appointmentIsTerminal || mutationPending}
                  required
                />
              </label>
              <div>
                <label>
                  Début
                  <input
                    name="startAt"
                    type="datetime-local"
                    value={draft.startAt}
                    onChange={(event) =>
                      setDraft((current) =>
                        current
                          ? { ...current, startAt: event.target.value }
                          : current,
                      )
                    }
                    disabled={appointmentIsTerminal || mutationPending}
                    required
                  />
                </label>
                <label>
                  Fin
                  <input
                    name="endAt"
                    type="datetime-local"
                    value={draft.endAt}
                    onChange={(event) =>
                      setDraft((current) =>
                        current
                          ? { ...current, endAt: event.target.value }
                          : current,
                      )
                    }
                    disabled={appointmentIsTerminal || mutationPending}
                    required
                  />
                </label>
              </div>
              <label>
                Lieu
                <input
                  name="location"
                  value={draft.location}
                  onChange={(event) =>
                    setDraft((current) =>
                      current
                        ? { ...current, location: event.target.value }
                        : current,
                    )
                  }
                  disabled={appointmentIsTerminal || mutationPending}
                />
              </label>
              <label>
                Objectif
                <textarea
                  name="description"
                  value={draft.description}
                  onChange={(event) =>
                    setDraft((current) =>
                      current
                        ? { ...current, description: event.target.value }
                        : current,
                    )
                  }
                  disabled={appointmentIsTerminal || mutationPending}
                  rows={4}
                />
              </label>
              <button
                className={styles.saveButton}
                type="submit"
                disabled={
                  mutationPending || appointmentIsTerminal || !draftChanged
                }
              >
                <Clock3 size={15} />
                {updateAppointment.isPending
                  ? "Enregistrement…"
                  : "Enregistrer les changements"}
              </button>
            </form>
            {appointmentIsTerminal ? (
              <p className={styles.terminalNotice}>
                Ce rendez-vous est clôturé. Ses informations sont conservées en
                lecture seule dans l’historique.
              </p>
            ) : (
              statusActions.length > 0 && (
                <div className={styles.quickActions}>
                  {statusActions.includes("confirmed") && (
                    <button
                      type="button"
                      disabled={mutationPending}
                      onClick={() => void changeStatus("confirmed")}
                    >
                      <CheckCircle2 size={15} /> Confirmer
                    </button>
                  )}
                  {statusActions.includes("completed") && (
                    <button
                      type="button"
                      disabled={mutationPending}
                      onClick={() => void changeStatus("completed")}
                    >
                      <CheckCircle2 size={15} /> Effectué
                    </button>
                  )}
                  {statusActions.includes("no_show") && (
                    <button
                      type="button"
                      disabled={mutationPending}
                      onClick={() => void changeStatus("no_show")}
                    >
                      <UserRoundX size={15} /> Non honoré
                    </button>
                  )}
                  {statusActions.includes("cancelled") && (
                    <button
                      type="button"
                      disabled={mutationPending}
                      onClick={() => setCancellationOpen(true)}
                    >
                      <XCircle size={15} /> Annuler
                    </button>
                  )}
                </div>
              )
            )}
            {cancellationOpen && !appointmentIsTerminal && (
              <div className={styles.cancellationPanel}>
                <strong>Annuler ce rendez-vous ?</strong>
                <p>
                  Il restera visible dans l’historique. L’événement Google sera
                  supprimé s’il est synchronisé.
                </p>
                <label>
                  Motif facultatif
                  <textarea
                    value={cancellationNote}
                    onChange={(event) =>
                      setCancellationNote(event.target.value)
                    }
                    rows={3}
                    maxLength={1_000}
                    disabled={mutationPending}
                  />
                </label>
                <div>
                  <button
                    type="button"
                    disabled={mutationPending}
                    onClick={() => setCancellationOpen(false)}
                  >
                    Retour
                  </button>
                  <button
                    type="button"
                    disabled={mutationPending}
                    onClick={() =>
                      void changeStatus("cancelled", cancellationNote)
                    }
                  >
                    Confirmer l’annulation
                  </button>
                </div>
              </div>
            )}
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
      {feedback && (
        <div
          className={styles.feedback}
          data-tone={feedback.tone}
          role="status"
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            aria-label="Fermer la notification"
            onClick={() => setFeedback(null)}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </section>
  );
}
