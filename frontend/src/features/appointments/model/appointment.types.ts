export type AppointmentType = "rdv_decouverte" | "rdv" | "rdv_closing";
export type AppointmentStatus =
  "planned" | "confirmed" | "completed" | "cancelled" | "no_show";

export type Appointment = {
  id: string;
  projectId: string;
  qualifiedLeadId: string;
  commercialId: string | null;
  appointmentType: AppointmentType;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  timezone: string;
  location: string | null;
  meetingUrl: string | null;
  status: AppointmentStatus;
  syncStatus: "not_synced" | "pending" | "synced" | "error";
  syncError: string | null;
  externalHtmlLink: string | null;
  version: number;
  lead: { name: string; email: string | null; phone: string | null } | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateAppointmentInput = {
  projectId: string;
  qualifiedLeadId: string;
  appointmentType: AppointmentType;
  title: string;
  description?: string;
  startAt: string;
  endAt: string;
  timezone: string;
  location?: string;
  meetingUrl?: string;
  syncToGoogle?: boolean;
  createGoogleMeet?: boolean;
};

export type UpdateAppointmentInput = Omit<
  CreateAppointmentInput,
  "projectId" | "qualifiedLeadId" | "syncToGoogle" | "createGoogleMeet"
> & { version: number };
