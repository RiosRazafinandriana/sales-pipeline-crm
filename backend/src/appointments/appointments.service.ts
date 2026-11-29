import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { AppointmentStatus, Column } from 'src/domain';
import { ProjectsService } from 'src/projects/projects.service';
import type {
  CreateAppointmentDto,
  SetAppointmentStatusDto,
  UpdateAppointmentDto,
} from './dto/appointment.dto';
import {
  AppointmentsRepository,
  type AppointmentRecord,
} from './appointments.repository';
import { GoogleCalendarService } from './google-calendar.service';

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly repository: AppointmentsRepository,
    private readonly projectsService: ProjectsService,
    private readonly googleCalendar: GoogleCalendarService,
  ) {}

  async create(dto: CreateAppointmentDto, user: AuthenticatedUser) {
    await this.projectsService.requireAccessibleProject(user.id, dto.projectId);
    const leadStatus = await this.repository.findLeadStatus(
      dto.projectId,
      dto.qualifiedLeadId,
    );
    if (!leadStatus) {
      throw new NotFoundException('Lead introuvable dans ce projet.');
    }
    if (leadStatus === Column.NOUVEAU) {
      throw new BadRequestException(
        'Le lead doit être pris en charge avant de planifier un rendez-vous.',
      );
    }
    if (leadStatus === Column.PERDU) {
      throw new BadRequestException(
        'Un rendez-vous ne peut pas être planifié pour un lead perdu.',
      );
    }
    this.validateRange(dto.startAt, dto.endAt);
    let appointment = await this.repository.create({
      p_project_id: dto.projectId,
      p_lead_id: dto.qualifiedLeadId,
      p_commercial_id: user.id,
      p_appointment_type: dto.appointmentType,
      p_title: dto.title.trim(),
      p_description: dto.description?.trim() || null,
      p_start_at: dto.startAt,
      p_end_at: dto.endAt,
      p_timezone: dto.timezone,
      p_location: dto.location?.trim() || null,
      p_meeting_url: dto.meetingUrl?.trim() || null,
      p_sync_requested: dto.syncToGoogle ?? false,
    });
    appointment =
      (await this.repository.findById(appointment.id)) ?? appointment;
    if (dto.syncToGoogle) {
      appointment = await this.syncCreatedAppointment(
        appointment,
        dto.createGoogleMeet ?? false,
      );
    }
    return this.toView(appointment);
  }

  async list(
    projectId: string,
    from: string,
    to: string,
    user: AuthenticatedUser,
  ) {
    await this.projectsService.requireAccessibleProject(user.id, projectId);
    this.validateRange(from, to);
    return (await this.repository.list(projectId, from, to)).map((item) =>
      this.toView(item),
    );
  }

  async update(id: string, dto: UpdateAppointmentDto, user: AuthenticatedUser) {
    const current = await this.requireAccessible(id, user);
    this.assertEditable(current.status);
    this.validateRange(dto.startAt, dto.endAt);
    let appointment = await this.repository.update({
      p_appointment_id: id,
      p_commercial_id: user.id,
      p_expected_version: dto.version,
      p_appointment_type: dto.appointmentType,
      p_title: dto.title.trim(),
      p_description: dto.description?.trim() || null,
      p_start_at: dto.startAt,
      p_end_at: dto.endAt,
      p_timezone: dto.timezone,
      p_location: dto.location?.trim() || null,
      p_meeting_url: dto.meetingUrl?.trim() || null,
    });
    appointment = { ...current, ...appointment };
    if (appointment.external_event_id)
      appointment = await this.syncUpdatedAppointment(appointment);
    return this.toView(appointment);
  }

  async setStatus(
    id: string,
    dto: SetAppointmentStatusDto,
    user: AuthenticatedUser,
  ) {
    const current = await this.requireAccessible(id, user);
    this.assertStatusTransition(current.status, dto.status);
    let appointment = await this.repository.setStatus({
      p_appointment_id: id,
      p_commercial_id: user.id,
      p_expected_version: dto.version,
      p_status: dto.status,
      p_note: dto.note?.trim() || null,
    });
    appointment = { ...current, ...appointment };
    if (
      appointment.external_event_id &&
      dto.status === AppointmentStatus.ANNULE
    ) {
      appointment = await this.syncCancelledAppointment(appointment);
    }
    return this.toView(appointment);
  }

  private assertEditable(status: AppointmentStatus) {
    if (
      status === AppointmentStatus.PLANIFIE ||
      status === AppointmentStatus.CONFIRME
    ) {
      return;
    }
    throw new BadRequestException(
      'Un rendez-vous clôturé ne peut plus être modifié.',
    );
  }

  private assertStatusTransition(
    current: AppointmentStatus,
    target: AppointmentStatus,
  ) {
    const allowedTransitions: Record<AppointmentStatus, AppointmentStatus[]> = {
      [AppointmentStatus.PLANIFIE]: [
        AppointmentStatus.CONFIRME,
        AppointmentStatus.EFFECTUE,
        AppointmentStatus.ABSENT,
        AppointmentStatus.ANNULE,
      ],
      [AppointmentStatus.CONFIRME]: [
        AppointmentStatus.EFFECTUE,
        AppointmentStatus.ABSENT,
        AppointmentStatus.ANNULE,
      ],
      [AppointmentStatus.EFFECTUE]: [],
      [AppointmentStatus.ANNULE]: [],
      [AppointmentStatus.ABSENT]: [],
    };

    if (allowedTransitions[current].includes(target)) return;
    throw new BadRequestException(
      `La transition du rendez-vous de "${current}" vers "${target}" n’est pas autorisée.`,
    );
  }

  private async requireAccessible(id: string, user: AuthenticatedUser) {
    const appointment = await this.repository.findById(id);
    if (!appointment) throw new NotFoundException('Rendez-vous introuvable.');
    await this.projectsService.requireAccessibleProject(
      user.id,
      appointment.project_id,
    );
    return appointment;
  }

  private validateRange(startAt: string, endAt: string) {
    const start = new Date(startAt);
    const end = new Date(endAt);
    if (
      !Number.isFinite(start.getTime()) ||
      !Number.isFinite(end.getTime()) ||
      end <= start
    ) {
      throw new BadRequestException(
        'La fin du rendez-vous doit être postérieure au début.',
      );
    }
  }

  private async syncCreatedAppointment(
    appointment: AppointmentRecord,
    createMeet: boolean,
  ) {
    try {
      const event = await this.googleCalendar.create(appointment, createMeet);
      return this.repository.updateGoogleSync(appointment.id, {
        external_provider: 'google',
        external_calendar_id: 'primary',
        external_event_id: event.eventId,
        external_html_link: event.htmlLink,
        meeting_url: event.meetingUrl,
        sync_status: 'synced',
        sync_error: null,
      });
    } catch (error) {
      return this.repository.updateGoogleSync(appointment.id, {
        sync_status: 'error',
        sync_error:
          error instanceof Error
            ? error.message
            : 'Synchronisation Google impossible',
      });
    }
  }

  private async syncUpdatedAppointment(appointment: AppointmentRecord) {
    try {
      await this.googleCalendar.update(appointment);
      return this.repository.updateGoogleSync(appointment.id, {
        sync_status: 'synced',
        sync_error: null,
      });
    } catch (error) {
      return this.repository.updateGoogleSync(appointment.id, {
        sync_status: 'error',
        sync_error:
          error instanceof Error
            ? error.message
            : 'Synchronisation Google impossible',
      });
    }
  }

  private async syncCancelledAppointment(appointment: AppointmentRecord) {
    try {
      await this.googleCalendar.cancel(appointment);
      return this.repository.updateGoogleSync(appointment.id, {
        sync_status: 'synced',
        sync_error: null,
      });
    } catch (error) {
      return this.repository.updateGoogleSync(appointment.id, {
        sync_status: 'error',
        sync_error:
          error instanceof Error
            ? error.message
            : 'Suppression Google impossible',
      });
    }
  }

  private toView(record: AppointmentRecord) {
    const lead = Array.isArray(record.qualified_leads)
      ? record.qualified_leads[0]
      : record.qualified_leads;
    return {
      id: record.id,
      projectId: record.project_id,
      qualifiedLeadId: record.qualified_lead_id,
      commercialId: record.commercial_id,
      appointmentType: record.appointment_type,
      title: record.title,
      description: record.description,
      startAt: record.start_at,
      endAt: record.end_at,
      timezone: record.timezone,
      location: record.location,
      meetingUrl: record.meeting_url,
      status: record.status,
      syncStatus: record.sync_status,
      syncError: record.sync_error,
      externalHtmlLink: record.external_html_link,
      version: Number(record.version),
      lead: lead
        ? {
            name: lead.full_name ?? 'Contact sans nom',
            email: lead.email,
            phone: lead.phone,
          }
        : null,
      createdAt: record.created_at,
      updatedAt: record.updated_at,
    };
  }
}
