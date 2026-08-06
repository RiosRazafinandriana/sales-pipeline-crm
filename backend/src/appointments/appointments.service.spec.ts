import { AppointmentType } from 'src/domain';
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

  beforeEach(() => jest.clearAllMocks());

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
});
