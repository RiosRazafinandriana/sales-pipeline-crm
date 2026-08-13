import { Injectable, Logger } from '@nestjs/common';
import { google } from 'googleapis';
import { MailService } from 'src/mail-account/mail.service';
import type { AppointmentRecord } from './appointments.repository';

@Injectable()
export class GoogleCalendarService {
  private readonly logger = new Logger(GoogleCalendarService.name);

  constructor(private readonly mailService: MailService) {}

  async create(
    appointment: AppointmentRecord,
    createMeet: boolean,
  ): Promise<{
    eventId: string;
    htmlLink: string | null;
    meetingUrl: string | null;
  }> {
    const auth = await this.mailService.getGoogleCalendarClient(
      appointment.commercial_id as string,
      appointment.project_id,
    );
    const calendar = google.calendar({ version: 'v3', auth });
    const lead = Array.isArray(appointment.qualified_leads)
      ? appointment.qualified_leads[0]
      : appointment.qualified_leads;
    const response = await calendar.events.insert({
      calendarId: 'primary',
      conferenceDataVersion: createMeet ? 1 : 0,
      sendUpdates: 'all',
      requestBody: {
        id: appointment.id.replaceAll('-', ''),
        summary: appointment.title,
        description: appointment.description,
        location: appointment.location,
        start: {
          dateTime: appointment.start_at,
          timeZone: appointment.timezone,
        },
        end: { dateTime: appointment.end_at, timeZone: appointment.timezone },
        attendees: lead?.email ? [{ email: lead.email }] : undefined,
        extendedProperties: {
          private: {
            monetiqAppointmentId: appointment.id,
            monetiqLeadId: appointment.qualified_lead_id,
          },
        },
        conferenceData: createMeet
          ? { createRequest: { requestId: `monetiq-${appointment.id}` } }
          : undefined,
      },
    });
    if (!response.data.id)
      throw new Error("Google n'a retourné aucun identifiant d'événement.");
    return {
      eventId: response.data.id,
      htmlLink: response.data.htmlLink ?? null,
      meetingUrl: response.data.hangoutLink ?? appointment.meeting_url,
    };
  }

  async update(appointment: AppointmentRecord): Promise<void> {
    if (!appointment.external_event_id || !appointment.commercial_id) return;
    const auth = await this.mailService.getGoogleCalendarClient(
      appointment.commercial_id,
      appointment.project_id,
    );
    const calendar = google.calendar({ version: 'v3', auth });
    await calendar.events.patch({
      calendarId: appointment.external_calendar_id ?? 'primary',
      eventId: appointment.external_event_id,
      sendUpdates: 'all',
      requestBody: {
        summary: appointment.title,
        description: appointment.description,
        location: appointment.location,
        start: {
          dateTime: appointment.start_at,
          timeZone: appointment.timezone,
        },
        end: { dateTime: appointment.end_at, timeZone: appointment.timezone },
      },
    });
  }

  async cancel(appointment: AppointmentRecord): Promise<void> {
    if (!appointment.external_event_id || !appointment.commercial_id) return;
    const auth = await this.mailService.getGoogleCalendarClient(
      appointment.commercial_id,
      appointment.project_id,
    );
    const calendar = google.calendar({ version: 'v3', auth });
    try {
      await calendar.events.delete({
        calendarId: appointment.external_calendar_id ?? 'primary',
        eventId: appointment.external_event_id,
        sendUpdates: 'all',
      });
    } catch (error) {
      this.logger.warn(
        `Suppression Google Calendar impossible pour ${appointment.id}.`,
      );
      throw error;
    }
  }
}
