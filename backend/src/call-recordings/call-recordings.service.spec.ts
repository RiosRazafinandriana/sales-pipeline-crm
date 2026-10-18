import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { CallRecordingsService } from './call-recordings.service';

describe('CallRecordingsService', () => {
  const user = { id: 'commercial-1', email: 'commercial@example.test' };
  const baseSession = {
    id: 'recording-1',
    project_id: 'project-1',
    qualified_lead_id: 'lead-1',
    commercial_id: user.id,
    interaction_id: null,
    storage_path: null,
    mime_type: null,
    size_bytes: null,
    duration_seconds: 0,
    status: 'pending' as const,
    expires_at: '2026-11-17T00:00:00.000Z',
    created_at: '2026-08-19T10:00:00.000Z',
  };

  function setup(
    callingMode: 'fake_softphone' | 'browser_recording' = 'browser_recording',
  ) {
    const repository = {
      findLead: jest
        .fn()
        .mockResolvedValue({ id: 'lead-1', project_id: 'project-1' }),
      create: jest.fn().mockResolvedValue(baseSession),
      findById: jest.fn().mockResolvedValue(baseSession),
      upload: jest.fn().mockResolvedValue(undefined),
      markUploaded: jest.fn().mockResolvedValue(undefined),
      markFailed: jest.fn().mockResolvedValue(undefined),
      interactionBelongsToLead: jest.fn().mockResolvedValue(true),
      findSessionCall: jest.fn().mockResolvedValue('interaction-1'),
      attach: jest.fn().mockResolvedValue(undefined),
      listByLead: jest.fn().mockResolvedValue([]),
      signedUrl: jest.fn(),
      listExpired: jest.fn().mockResolvedValue([]),
      remove: jest.fn(),
      delete: jest.fn(),
    };
    const projects = {
      requireAccessibleProject: jest.fn().mockResolvedValue({
        id: 'project-1',
        callingMode,
      }),
    };
    return {
      repository,
      projects,
      service: new CallRecordingsService(
        repository as never,
        projects as never,
      ),
    };
  }

  it('crée une session uniquement lorsque le projet active la capture navigateur', async () => {
    const enabled = setup();
    await expect(
      enabled.service.createSession('lead-1', user),
    ).resolves.toEqual(baseSession);
    expect(enabled.repository.create).toHaveBeenCalledWith({
      project_id: 'project-1',
      qualified_lead_id: 'lead-1',
      commercial_id: user.id,
    });

    const disabled = setup('fake_softphone');
    await expect(
      disabled.service.createSession('lead-1', user),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse de modifier la session d’un autre commercial', async () => {
    const context = setup();
    context.repository.findById.mockResolvedValue({
      ...baseSession,
      commercial_id: 'commercial-2',
    });
    await expect(
      context.service.upload('recording-1', undefined, 5, user),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rattache la session à l’unique appel créé depuis son démarrage', async () => {
    const context = setup();
    await expect(
      context.service.attach('recording-1', undefined, user),
    ).resolves.toEqual({
      id: 'recording-1',
      interactionId: 'interaction-1',
    });
    expect(context.repository.attach).toHaveBeenCalledWith(
      'recording-1',
      'interaction-1',
    );
  });

  it('refuse un rattachement ambigu', async () => {
    const context = setup();
    context.repository.findSessionCall.mockResolvedValue(null);
    await expect(
      context.service.attach('recording-1', undefined, user),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
