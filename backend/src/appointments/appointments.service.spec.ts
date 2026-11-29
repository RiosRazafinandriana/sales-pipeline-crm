import { BadRequestException } from '@nestjs/common';
import { AppointmentStatus, AppointmentType, Column } from 'src/domain';
import { AppointmentsService } from './appointments.service';

describe('AppointmentsService', () => {
  const user = { id: 'commercial-1', email: 'commercial@test.local' };
  const baseRecord = {
    id: 'appointment-1',
    project_id: 'project-1',
    qualified_lead_id: 'lead-1',
    commercial_id: user.id,
    appointment_type: AppointmentType.DECOUVERTE,
    title: 'RDV découverte · Amina',
    description: 'Comprendre le besoin',
    start_at: '2026-08-10T08:00:00.000Z',
    end_at: '2026-08-10T09:00:00.000Z',
    timezone: 'Indian/Antananarivo',
    location: null,
    meeting_url: null,
    status: 'planned',
    external_provider: null,
    external_calendar_id: null,
    external_event_id: null,
    external_html_link: null,
    sync_status: 'not_synced',
    sync_error: null,
    version: 1,
    created_at: '2026-08-06T12:00:00.000Z',
    updated_at: '2026-08-06T12:00:00.000Z',
    qualified_leads: {
      full_name: 'Amina',
      email: 'amina@test.local',
      phone: null,
    },
  } as const;

  const repository = {
    create: jest.fn(),
    findLeadStatus: jest.fn(),
    findById: jest.fn(),
    list: jest.fn(),
    update: jest.fn(),
    setStatus: jest.fn(),
    updateGoogleSync: jest.fn(),
  };
  const projectsService = { requireAccessibleProject: jest.fn() };
  const googleCalendar = {
    create: jest.fn(),
    update: jest.fn(),
    cancel: jest.fn(),
  };
  const service = new AppointmentsService(
    repository as never,
    projectsService as never,
    googleCalendar as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    repository.findLeadStatus.mockResolvedValue(Column.EN_QUALIFICATION);
  });

  it('checks project access and persists the appointment', async () => {
    repository.create.mockResolvedValue(baseRecord);
    repository.findById.mockResolvedValue(baseRecord);

    const result = await service.create(
      {
        projectId: 'project-1',
        qualifiedLeadId: 'lead-1',
        appointmentType: AppointmentType.DECOUVERTE,
        title: baseRecord.title,
        description: baseRecord.description,
        startAt: baseRecord.start_at,
        endAt: baseRecord.end_at,
        timezone: baseRecord.timezone,
      },
      user,
    );

    expect(projectsService.requireAccessibleProject).toHaveBeenCalledWith(
      user.id,
      'project-1',
    );
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        p_lead_id: 'lead-1',
        p_sync_requested: false,
      }),
    );
    expect(result.id).toBe(baseRecord.id);
  });

  it('refuses to schedule an appointment for a new lead', async () => {
    repository.findLeadStatus.mockResolvedValue(Column.NOUVEAU);

    await expect(
      service.create(
        {
          projectId: 'project-1',
          qualifiedLeadId: 'lead-1',
          appointmentType: AppointmentType.DECOUVERTE,
          title: baseRecord.title,
          startAt: baseRecord.start_at,
          endAt: baseRecord.end_at,
          timezone: baseRecord.timezone,
        },
        user,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(repository.create).not.toHaveBeenCalled();
  });

  it('refuses to schedule an appointment for a lost lead', async () => {
    repository.findLeadStatus.mockResolvedValue(Column.PERDU);

    await expect(
      service.create(
        {
          projectId: 'project-1',
          qualifiedLeadId: 'lead-1',
          appointmentType: AppointmentType.DECOUVERTE,
          title: baseRecord.title,
          startAt: baseRecord.start_at,
          endAt: baseRecord.end_at,
          timezone: baseRecord.timezone,
        },
        user,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(repository.create).not.toHaveBeenCalled();
  });

  it('keeps the internal appointment and exposes a sync error when Google fails', async () => {
    repository.create.mockResolvedValue({
      ...baseRecord,
      sync_status: 'pending',
    });
    repository.findById.mockResolvedValue({
      ...baseRecord,
      sync_status: 'pending',
    });
    googleCalendar.create.mockRejectedValue(new Error('calendar unavailable'));
    repository.updateGoogleSync.mockResolvedValue({
      ...baseRecord,
      sync_status: 'error',
      sync_error: 'calendar unavailable',
    });

    const result = await service.create(
      {
        projectId: 'project-1',
        qualifiedLeadId: 'lead-1',
        appointmentType: AppointmentType.DECOUVERTE,
        title: baseRecord.title,
        startAt: baseRecord.start_at,
        endAt: baseRecord.end_at,
        timezone: baseRecord.timezone,
        syncToGoogle: true,
      },
      user,
    );

    expect(result.syncStatus).toBe('error');
    expect(repository.updateGoogleSync).toHaveBeenCalledWith(
      baseRecord.id,
      expect.objectContaining({ sync_status: 'error' }),
    );
  });

  it.each([
    AppointmentStatus.CONFIRME,
    AppointmentStatus.EFFECTUE,
    AppointmentStatus.ABSENT,
  ])(
    'keeps the status %s internal without updating Google Calendar',
    async (status) => {
      repository.findById.mockResolvedValue({
        ...baseRecord,
        external_provider: 'google',
        external_calendar_id: 'primary',
        external_event_id: 'event-1',
        sync_status: 'synced',
      });
      repository.setStatus.mockResolvedValue({
        ...baseRecord,
        status,
        version: 2,
      });

      const result = await service.setStatus(
        baseRecord.id,
        { version: 1, status },
        user,
      );

      expect(result.status).toBe(status);
      expect(googleCalendar.update).not.toHaveBeenCalled();
      expect(googleCalendar.cancel).not.toHaveBeenCalled();
    },
  );

  it('rejects a transition from a terminal appointment', async () => {
    repository.findById.mockResolvedValue({
      ...baseRecord,
      status: AppointmentStatus.EFFECTUE,
    });

    await expect(
      service.setStatus(
        baseRecord.id,
        { version: 1, status: AppointmentStatus.ABSENT },
        user,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(repository.setStatus).not.toHaveBeenCalled();
  });

  it('rejects edits on a cancelled appointment', async () => {
    repository.findById.mockResolvedValue({
      ...baseRecord,
      status: AppointmentStatus.ANNULE,
    });

    await expect(
      service.update(
        baseRecord.id,
        {
          version: 1,
          appointmentType: AppointmentType.DECOUVERTE,
          title: baseRecord.title,
          description: baseRecord.description,
          startAt: baseRecord.start_at,
          endAt: baseRecord.end_at,
          timezone: baseRecord.timezone,
        },
        user,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(repository.update).not.toHaveBeenCalled();
  });

  it('deletes a synced Google event when cancelling an appointment', async () => {
    const syncedRecord = {
      ...baseRecord,
      external_provider: 'google' as const,
      external_calendar_id: 'primary',
      external_event_id: 'event-1',
      sync_status: 'synced' as const,
    };
    repository.findById.mockResolvedValue(syncedRecord);
    repository.setStatus.mockResolvedValue({
      ...syncedRecord,
      status: AppointmentStatus.ANNULE,
      sync_status: 'pending',
      version: 2,
    });
    googleCalendar.cancel.mockResolvedValue(undefined);
    repository.updateGoogleSync.mockResolvedValue({
      ...syncedRecord,
      status: AppointmentStatus.ANNULE,
      sync_status: 'synced',
      version: 2,
    });

    const result = await service.setStatus(
      baseRecord.id,
      {
        version: 1,
        status: AppointmentStatus.ANNULE,
        note: 'Client indisponible',
      },
      user,
    );

    expect(googleCalendar.cancel).toHaveBeenCalled();
    expect(result.status).toBe(AppointmentStatus.ANNULE);
  });
});
