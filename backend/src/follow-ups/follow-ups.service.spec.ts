import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Column, Transition } from 'src/domain';
import { KanbanTransitionService } from 'src/kanban/kanban-transition.service';
import { MailService } from 'src/mail-account/mail.service';
import { ProjectsService } from 'src/projects/projects.service';
import { FollowUpsRepository } from './follow-ups.repository';
import { FollowUpsService } from './follow-ups.service';

const user = {
  id: '72896754-e25c-44ce-b477-f35072641ecc',
  email: 'com@test.fr',
};
const task = {
  id: '0496df31-3ad1-485a-a27e-c86948ef7ebe',
  project_id: 'd55942e2-7122-4232-9317-830fffc53b9d',
  devis_id: '658c8ac7-626a-468a-fd4c-25111a25c0e9',
  status: 'pending_approval',
  devis: {
    id: '658c8ac7-626a-468a-fd4c-25111a25c0e9',
    devis_number: 'DEV-2026-001',
    devis_status: 'envoyé',
    qualified_leads: {
      id: '0496df31-3ad1-485a-a27e-c86948ef7ebe',
      project_id: 'd55942e2-7122-4232-9317-830fffc53b9d',
      full_name: 'Jean Test',
      email: 'jean@test.fr',
      phone: null,
      lead_status: 'a_relancer',
    },
  },
};

describe('FollowUpsService', () => {
  let service: FollowUpsService;
  const repository = {
    refreshQueue: jest.fn().mockResolvedValue([]),
    replacePolicy: jest.fn(),
    findPolicy: jest.fn(),
    findTask: jest.fn().mockResolvedValue(task),
    listTasks: jest.fn().mockResolvedValue([]),
    requireQuote: jest.fn((value) => ({
      quote: value.devis,
      lead: value.devis.qualified_leads,
    })),
    claim: jest.fn().mockResolvedValue(true),
    markSent: jest.fn(),
    releaseClaim: jest.fn(),
    conflict: jest.fn((message: string) => {
      throw new ConflictException(message);
    }),
  };
  const projects = { requireAccessibleProject: jest.fn() };
  const mail = {
    sendMail: jest.fn().mockResolvedValue({ messageId: 'gmail-1' }),
  };
  const kanbanTransitions = { execute: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    repository.refreshQueue.mockResolvedValue([]);
    repository.findTask.mockResolvedValue(task);
    repository.claim.mockResolvedValue(true);
    mail.sendMail.mockResolvedValue({ messageId: 'gmail-1' });
    const module = await Test.createTestingModule({
      providers: [
        FollowUpsService,
        { provide: FollowUpsRepository, useValue: repository },
        { provide: ProjectsService, useValue: projects },
        { provide: MailService, useValue: mail },
        { provide: KanbanTransitionService, useValue: kanbanTransitions },
      ],
    }).compile();
    service = module.get(FollowUpsService);
  });

  it('refuse un plan actif sans étape', async () => {
    await expect(
      service.savePolicy(
        task.project_id,
        {
          isActive: true,
          sendTime: '09:00',
          timezone: 'Europe/Paris',
          steps: [],
        },
        user,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.replacePolicy).not.toHaveBeenCalled();
  });

  it('utilise la transition Kanban standard quand une relance arrive à échéance', async () => {
    repository.refreshQueue.mockResolvedValueOnce([
      {
        follow_up_id: task.id,
        lead_id: task.devis.qualified_leads.id,
        quote_id: task.devis_id,
      },
    ]);

    await service.refreshSafely();

    expect(kanbanTransitions.execute).toHaveBeenCalledWith(
      Column.DEVIS_ENVOYE,
      Transition.DEVIS_ENVOYE_VERS_A_RELANCER,
      {
        idLead: task.devis.qualified_leads.id,
        idQuote: task.devis_id,
      },
    );
  });

  it('refuse deux étapes au même délai', async () => {
    await expect(
      service.savePolicy(
        task.project_id,
        {
          isActive: true,
          sendTime: '09:00',
          timezone: 'Europe/Paris',
          steps: [
            { position: 1, delayDays: 2, label: 'Première' },
            { position: 2, delayDays: 2, label: 'Deuxième' },
          ],
        },
        user,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('place les relances à valider avant les échéances planifiées', async () => {
    const scheduledAt = '2026-08-10T09:00:00.000Z';
    const pendingAt = '2026-08-07T09:00:00.000Z';
    repository.listTasks.mockResolvedValueOnce([
      {
        ...task,
        id: 'scheduled-task',
        status: 'scheduled',
        scheduled_at: scheduledAt,
      },
      {
        ...task,
        id: 'pending-task',
        status: 'pending_approval',
        scheduled_at: pendingAt,
      },
    ]);

    const result = await service.list(task.project_id, undefined, user);

    expect(result.map((item) => item.id)).toEqual([
      'pending-task',
      'scheduled-task',
    ]);
  });

  it('réserve, envoie puis finalise une relance sans interaction message doublon', async () => {
    const result = await service.send(
      task.id,
      { subject: 'Votre devis', body: 'Bonjour Jean' },
      [],
      user,
    );
    expect(repository.claim).toHaveBeenCalledWith(task.id, user.id);
    expect(mail.sendMail).toHaveBeenCalledWith(
      user,
      {
        usage: 'follow_ups',
        projectId: task.project_id,
        to: 'jean@test.fr',
        subject: 'Votre devis',
        body: 'Bonjour Jean',
        htmlBody: undefined,
      },
      [],
    );
    expect(repository.markSent).toHaveBeenCalledWith(
      task.id,
      user.id,
      'Votre devis',
      'Bonjour Jean',
    );
    expect(result).toEqual({ messageId: 'gmail-1' });
  });

  it('rend la relance à nouveau validable si Gmail échoue', async () => {
    mail.sendMail.mockRejectedValueOnce(new Error('Gmail indisponible'));
    await expect(
      service.send(
        task.id,
        { subject: 'Votre devis', body: 'Bonjour Jean' },
        [],
        user,
      ),
    ).rejects.toThrow('Gmail indisponible');
    expect(repository.releaseClaim).toHaveBeenCalledWith(
      task.id,
      user.id,
      'Gmail indisponible',
    );
    expect(repository.markSent).not.toHaveBeenCalled();
  });
});
