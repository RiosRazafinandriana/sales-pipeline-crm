import { BadRequestException } from '@nestjs/common';
import { AdminProjectsRepository } from './admin-projects.repository';
import {
  AdminProjectsService,
  normalizeProjectSlug,
} from './admin-projects.service';

describe('AdminProjectsService', () => {
  const findAccount = jest.fn();
  const createProject = jest.fn();
  const repository = {
    findAccount,
    create: createProject,
  } as unknown as jest.Mocked<AdminProjectsRepository>;
  const service = new AdminProjectsService(repository);

  beforeEach(() => jest.clearAllMocks());

  it('normalise un nom accentué en slug stable', () => {
    expect(normalizeProjectSlug(' Célébrations & Voyages 2026 ')).toBe(
      'celebrations-voyages-2026',
    );
  });

  it('refuse de créer un projet pour un client inactif', async () => {
    findAccount.mockResolvedValue({
      id: 'd6194d59-66df-4e49-8d7f-f7738a4cc487',
      account_name: 'Client',
      is_active: false,
    });

    await expect(
      service.create({
        accountId: 'd6194d59-66df-4e49-8d7f-f7738a4cc487',
        name: 'Projet',
        slug: 'projet',
        callingMode: 'fake_softphone',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(createProject).not.toHaveBeenCalled();
  });

  it('construit explicitement les valeurs sûres lors de la création', async () => {
    const account = {
      id: 'd6194d59-66df-4e49-8d7f-f7738a4cc487',
      account_name: 'Client',
      is_active: true,
    };
    findAccount.mockResolvedValue(account);
    createProject.mockResolvedValue({
      id: '74e31419-49b0-4c64-9596-25da4d26a21e',
      account_id: account.id,
      project_name: 'Projet été',
      project_slug: 'projet-ete',
      status: 'active',
      calling_mode: 'browser_recording',
      created_at: '2026-10-27T00:00:00Z',
      updated_at: '2026-10-27T00:00:00Z',
      archived_at: null,
    });

    await service.create({
      accountId: account.id,
      name: ' Projet été ',
      slug: 'Projet Été',
      callingMode: 'browser_recording',
    });

    expect(createProject).toHaveBeenCalledWith({
      account_id: account.id,
      project_name: 'Projet été',
      project_slug: 'projet-ete',
      calling_mode: 'browser_recording',
      status: 'active',
      custom_fields: {},
    });
  });
});
