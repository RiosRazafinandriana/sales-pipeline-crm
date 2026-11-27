import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ProjectsService } from 'src/projects/projects.service';
import { KanbanRepository } from './kanban.repository';
import { KanbanService } from './kanban.service';

describe('KanbanService treatment lock', () => {
  const repository = {
    getLeadTreatmentSnapshot: jest.fn(),
    acquireLeadTreatment: jest.fn(),
    heartbeatLeadTreatment: jest.fn(),
    releaseLeadTreatment: jest.fn(),
    getLeadsByStatus: jest.fn(),
    setLeadPriority: jest.fn(),
  };
  const projects = {
    requireAccessibleProject: jest.fn(),
  };
  let service: KanbanService;

  const availableLead = {
    project_id: 'project-1',
    version: 4,
    treatment_commercial_id: null,
    treatment_started_at: null,
    treatment_expires_at: null,
    treatment_mode: null,
    treatment_action: null,
    treatment_commercial: null,
  };
  const ownedLead = {
    ...availableLead,
    version: 5,
    treatment_commercial_id: 'commercial-1',
    treatment_started_at: '2026-08-05T08:00:00.000Z',
    treatment_expires_at: '2026-08-05T08:02:00.000Z',
    treatment_mode: 'manual' as const,
    treatment_action: null,
    treatment_commercial: {
      id: 'commercial-1',
      first_name: 'Rindra',
      last_name: 'Test',
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        KanbanService,
        { provide: KanbanRepository, useValue: repository },
        { provide: ProjectsService, useValue: projects },
      ],
    }).compile();
    service = module.get(KanbanService);
  });

  it('acquires a shared treatment lock and returns its owner', async () => {
    repository.getLeadTreatmentSnapshot
      .mockResolvedValueOnce(availableLead)
      .mockResolvedValueOnce(ownedLead);
    repository.acquireLeadTreatment.mockResolvedValue(true);

    await expect(
      service.acquireTreatment('commercial-1', 'lead-1', 'manual'),
    ).resolves.toEqual({
      treatment: {
        userId: 'commercial-1',
        userName: 'Rindra Test',
        startedAt: ownedLead.treatment_started_at,
        expiresAt: ownedLead.treatment_expires_at,
        mode: 'manual',
      },
      version: 5,
    });
    expect(projects.requireAccessibleProject).toHaveBeenCalledWith(
      'commercial-1',
      'project-1',
    );
    expect(repository.acquireLeadTreatment).toHaveBeenCalledWith(
      'lead-1',
      'commercial-1',
      'manual',
      undefined,
    );
  });

  it('rejects a second commercial when the lead is already locked', async () => {
    repository.getLeadTreatmentSnapshot
      .mockResolvedValueOnce(availableLead)
      .mockResolvedValueOnce({
        ...ownedLead,
        treatment_commercial_id: 'commercial-2',
        treatment_commercial: {
          id: 'commercial-2',
          first_name: 'Soa',
          last_name: 'Rabe',
        },
      });
    repository.acquireLeadTreatment.mockResolvedValue(false);

    await expect(
      service.acquireTreatment('commercial-1', 'lead-1', 'manual'),
    ).rejects.toThrow(
      new ConflictException('Ce lead est déjà traité par Soa Rabe.'),
    );
  });

  it('rejects a heartbeat after ownership or expiry was lost', async () => {
    repository.getLeadTreatmentSnapshot.mockResolvedValue(availableLead);
    repository.heartbeatLeadTreatment.mockResolvedValue(false);

    await expect(
      service.heartbeatTreatment('commercial-1', 'lead-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('releases only the authenticated commercial lock', async () => {
    repository.getLeadTreatmentSnapshot.mockResolvedValue(ownedLead);
    repository.releaseLeadTreatment.mockResolvedValue(true);

    await expect(
      service.releaseTreatment('commercial-1', 'lead-1'),
    ).resolves.toEqual({ treatment: null });
    expect(repository.releaseLeadTreatment).toHaveBeenCalledWith(
      'lead-1',
      'commercial-1',
      undefined,
      undefined,
    );
  });

  it('preserves a manual lock when an automatic release no longer matches', async () => {
    repository.getLeadTreatmentSnapshot.mockResolvedValue(ownedLead);
    repository.releaseLeadTreatment.mockResolvedValue(false);

    await expect(
      service.releaseTreatment('commercial-1', 'lead-1', 'action', 'call'),
    ).resolves.toEqual({
      treatment: {
        userId: 'commercial-1',
        userName: 'Rindra Test',
        startedAt: ownedLead.treatment_started_at,
        expiresAt: ownedLead.treatment_expires_at,
        mode: 'manual',
      },
      version: 5,
    });
  });

  it('requires an active owned lock for a business transition', async () => {
    repository.getLeadTreatmentSnapshot.mockResolvedValue(availableLead);

    await expect(
      service.requireTreatmentForAction('commercial-1', 'lead-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('does not expose a missing lead', async () => {
    repository.getLeadTreatmentSnapshot.mockResolvedValue(null);

    await expect(
      service.acquireTreatment('commercial-1', 'missing-lead', 'manual'),
    ).rejects.toThrow(NotFoundException);
    expect(repository.acquireLeadTreatment).not.toHaveBeenCalled();
  });
});
