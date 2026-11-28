import { BadRequestException } from '@nestjs/common';
import { AdminProjectsRepository } from './admin-projects.repository';
import {
  AdminProjectsService,
  normalizeProjectSlug,
} from './admin-projects.service';

describe('AdminProjectsService', () => {
  const findAccount = jest.fn();
  const findProject = jest.fn();
  const createProject = jest.fn();
  const updateProject = jest.fn();
  const listAssignments = jest.fn();
  const listCommercials = jest.fn();
  const listCommercialsByAccount = jest.fn();
  const listProjectCommercialIds = jest.fn();
  const removeProjectAssignments = jest.fn();
  const addProjectAssignments = jest.fn();
  const countQualifiedLeads = jest.fn();
  const countQuotes = jest.fn();
  const countAppointments = jest.fn();
  const countPendingFollowUps = jest.fn();
  const hasCustomFieldValues = jest.fn();
  const repository = {
    findAccount,
    findProject,
    create: createProject,
    update: updateProject,
    listAssignments,
    listCommercials,
    listCommercialsByAccount,
    listProjectCommercialIds,
    removeProjectAssignments,
    addProjectAssignments,
    countQualifiedLeads,
    countQuotes,
    countAppointments,
    countPendingFollowUps,
    hasCustomFieldValues,
  } as unknown as jest.Mocked<AdminProjectsRepository>;
  const service = new AdminProjectsService(repository);

  beforeEach(() => {
    jest.clearAllMocks();
    hasCustomFieldValues.mockResolvedValue(false);
    removeProjectAssignments.mockResolvedValue(undefined);
    addProjectAssignments.mockResolvedValue(undefined);
  });

  const project = {
    id: '74e31419-49b0-4c64-9596-25da4d26a21e',
    account_id: 'd6194d59-66df-4e49-8d7f-f7738a4cc487',
    project_name: 'Projet',
    project_slug: 'projet',
    status: 'active' as const,
    calling_mode: 'fake_softphone' as const,
    created_at: '2026-10-27T00:00:00Z',
    updated_at: '2026-10-27T00:00:00Z',
    archived_at: null,
    custom_fields: {},
  };
  const commercialOne = {
    id: '3bba9903-5ea8-4be1-8896-69c61e064c66',
    account_id: project.account_id,
    first_name: 'Ada',
    last_name: 'Lovelace',
    is_active: true,
    users: { email: 'ada@example.com' },
  };
  const commercialTwo = {
    id: 'f0a69564-2a72-43cb-bb77-eb8771688ce9',
    account_id: project.account_id,
    first_name: 'Grace',
    last_name: 'Hopper',
    is_active: false,
    users: [{ email: 'grace@example.com' }],
  };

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
      custom_fields: {},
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

  it('transforme les champs personnalisés en configuration JSONB ordonnée', async () => {
    const account = {
      id: 'd6194d59-66df-4e49-8d7f-f7738a4cc487',
      account_name: 'Client',
      is_active: true,
    };
    findAccount.mockResolvedValue(account);
    createProject.mockResolvedValue(project);

    await service.create({
      accountId: account.id,
      name: 'Projet',
      slug: 'projet',
      callingMode: 'fake_softphone',
      customFields: [
        {
          key: 'destination',
          label: ' Destination ',
          type: 'text',
          required: true,
        },
        {
          key: 'nombre_voyageurs',
          label: 'Nombre de voyageurs',
          type: 'number',
          required: true,
        },
      ],
    });

    expect(createProject).toHaveBeenCalledWith(
      expect.objectContaining({
        custom_fields: {
          destination: {
            label: 'Destination',
            type: 'text',
            required: true,
            position: 0,
          },
          nombre_voyageurs: {
            label: 'Nombre de voyageurs',
            type: 'number',
            required: true,
            position: 1,
          },
        },
      }),
    );
  });

  it('refuse deux champs personnalisés ayant la même clé', async () => {
    findAccount.mockResolvedValue({
      id: project.account_id,
      account_name: 'Client',
      is_active: true,
    });

    await expect(
      service.create({
        accountId: project.account_id,
        name: 'Projet',
        slug: 'projet',
        callingMode: 'fake_softphone',
        customFields: [
          {
            key: 'destination',
            label: 'Destination',
            type: 'text',
            required: true,
          },
          {
            key: 'destination',
            label: 'Autre destination',
            type: 'text',
            required: true,
          },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(createProject).not.toHaveBeenCalled();
  });

  it('retourne les champs personnalisés du détail dans leur ordre configuré', async () => {
    findProject.mockResolvedValue({
      ...project,
      custom_fields: {
        voyageurs: {
          label: 'Nombre de voyageurs',
          type: 'number',
          required: true,
          position: 1,
        },
        destination: {
          label: 'Destination',
          type: 'text',
          required: true,
          position: 0,
        },
      },
    });
    findAccount.mockResolvedValue({
      id: project.account_id,
      account_name: 'Client',
      is_active: true,
    });
    listAssignments.mockResolvedValue([]);
    listCommercials.mockResolvedValue([]);

    await expect(service.detail(project.id)).resolves.toMatchObject({
      customFields: [
        {
          key: 'destination',
          label: 'Destination',
          type: 'text',
          required: true,
          position: 0,
        },
        {
          key: 'voyageurs',
          label: 'Nombre de voyageurs',
          type: 'number',
          required: true,
          position: 1,
        },
      ],
    });
  });

  it('rend consultable une ancienne configuration non typée', async () => {
    findProject.mockResolvedValue({
      ...project,
      custom_fields: { destination: null },
    });
    findAccount.mockResolvedValue({
      id: project.account_id,
      account_name: 'Client',
      is_active: true,
    });
    listAssignments.mockResolvedValue([]);
    listCommercials.mockResolvedValue([]);

    await expect(service.detail(project.id)).resolves.toMatchObject({
      customFields: [
        {
          key: 'destination',
          label: 'destination',
          type: null,
          required: true,
          position: 0,
        },
      ],
    });
  });

  it('indique si un champ personnalisé possède déjà des valeurs', async () => {
    findProject.mockResolvedValue({
      ...project,
      custom_fields: {
        destination: {
          label: 'Destination',
          type: 'text',
          required: true,
          position: 0,
        },
      },
    });
    findAccount.mockResolvedValue({
      id: project.account_id,
      account_name: 'Client',
      is_active: true,
    });
    listAssignments.mockResolvedValue([]);
    listCommercials.mockResolvedValue([]);
    hasCustomFieldValues.mockResolvedValue(true);

    await expect(service.detail(project.id)).resolves.toMatchObject({
      customFields: [{ key: 'destination', hasValues: true }],
    });
  });

  it('liste les commerciaux du client avec leur état d’affectation', async () => {
    findProject.mockResolvedValue(project);
    listCommercialsByAccount.mockResolvedValue([commercialOne, commercialTwo]);
    listProjectCommercialIds.mockResolvedValue([commercialOne.id]);

    await expect(service.commercialOptions(project.id)).resolves.toEqual({
      projectId: project.id,
      projectName: project.project_name,
      commercials: [
        {
          id: commercialOne.id,
          name: 'Ada Lovelace',
          email: 'ada@example.com',
          isActive: true,
          assigned: true,
        },
        {
          id: commercialTwo.id,
          name: 'Grace Hopper',
          email: 'grace@example.com',
          isActive: false,
          assigned: false,
        },
      ],
    });
  });

  it('refuse une affectation avec un commercial d’un autre client', async () => {
    findProject.mockResolvedValue(project);
    listCommercialsByAccount.mockResolvedValue([commercialOne]);

    await expect(
      service.setCommercials(project.id, {
        commercialIds: [commercialTwo.id],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(removeProjectAssignments).not.toHaveBeenCalled();
    expect(addProjectAssignments).not.toHaveBeenCalled();
  });

  it('retire avant d’ajouter et préserve les autres affectations', async () => {
    findProject.mockResolvedValue(project);
    listCommercialsByAccount.mockResolvedValue([commercialOne, commercialTwo]);
    listProjectCommercialIds
      .mockResolvedValueOnce([commercialOne.id])
      .mockResolvedValueOnce([commercialTwo.id]);

    await service.setCommercials(project.id, {
      commercialIds: [commercialTwo.id, commercialTwo.id],
    });

    expect(removeProjectAssignments).toHaveBeenCalledWith(project.id, [
      commercialOne.id,
    ]);
    expect(addProjectAssignments).toHaveBeenCalledWith(project.id, [
      commercialTwo.id,
    ]);
    expect(removeProjectAssignments.mock.invocationCallOrder[0]).toBeLessThan(
      addProjectAssignments.mock.invocationCallOrder[0],
    );
  });

  it("autorise la modification du libellé d'un champ utilisé", async () => {
    const configuredProject = {
      ...project,
      custom_fields: {
        destination: {
          label: 'Destination',
          type: 'text' as const,
          required: true,
          position: 0,
        },
      },
    };
    findProject.mockResolvedValue(configuredProject);
    findAccount.mockResolvedValue({
      id: project.account_id,
      account_name: 'Client',
      is_active: true,
    });
    listAssignments.mockResolvedValue([]);
    listCommercials.mockResolvedValue([]);
    hasCustomFieldValues.mockResolvedValue(true);
    updateProject.mockResolvedValue(configuredProject);

    await service.update(project.id, {
      customFields: [
        {
          key: 'destination',
          label: 'Destination souhaitée',
          type: 'text',
          required: true,
        },
      ],
    });

    expect(updateProject).toHaveBeenCalledWith(
      project.id,
      expect.objectContaining({
        custom_fields: {
          destination: {
            label: 'Destination souhaitée',
            type: 'text',
            required: true,
            position: 0,
          },
        },
      }),
    );
  });

  it.each([
    {
      label: 'le changement de type',
      fields: [
        {
          key: 'destination',
          label: 'Destination',
          type: 'number' as const,
          required: true as const,
        },
      ],
    },
    { label: 'la suppression', fields: [] },
    {
      label: 'le renommage de clé',
      fields: [
        {
          key: 'lieu',
          label: 'Destination',
          type: 'text' as const,
          required: true as const,
        },
      ],
    },
  ])('refuse $label lorsque le champ est utilisé', async ({ fields }) => {
    findProject.mockResolvedValue({
      ...project,
      custom_fields: {
        destination: {
          label: 'Destination',
          type: 'text',
          required: true,
          position: 0,
        },
      },
    });
    hasCustomFieldValues.mockResolvedValue(true);

    await expect(
      service.update(project.id, { customFields: fields }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(updateProject).not.toHaveBeenCalled();
  });

  it("autorise le changement de type lorsque le champ n'a aucune valeur", async () => {
    const configuredProject = {
      ...project,
      custom_fields: {
        destination: {
          label: 'Destination',
          type: 'text' as const,
          required: true,
          position: 0,
        },
      },
    };
    findProject.mockResolvedValue(configuredProject);
    findAccount.mockResolvedValue({
      id: project.account_id,
      account_name: 'Client',
      is_active: true,
    });
    listAssignments.mockResolvedValue([]);
    listCommercials.mockResolvedValue([]);
    updateProject.mockResolvedValue(configuredProject);

    await service.update(project.id, {
      customFields: [
        {
          key: 'destination',
          label: 'Destination',
          type: 'number',
          required: true,
        },
      ],
    });

    expect(updateProject).toHaveBeenCalledWith(
      project.id,
      expect.objectContaining({
        custom_fields: {
          destination: {
            label: 'Destination',
            type: 'number',
            required: true,
            position: 0,
          },
        },
      }),
    );
  });

  it('conserve les configurations héritées en lecture seule', async () => {
    findProject.mockResolvedValue({
      ...project,
      custom_fields: { destination: null },
    });

    await expect(
      service.update(project.id, { customFields: [] }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(updateProject).not.toHaveBeenCalled();
  });

  it("refuse de modifier le mode d'appel d'un projet archivé", async () => {
    findProject.mockResolvedValue({ ...project, status: 'archived' });

    await expect(
      service.update(project.id, { callingMode: 'browser_recording' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(updateProject).not.toHaveBeenCalled();
  });

  it('refuse de réactiver un projet dont le client est inactif', async () => {
    findProject.mockResolvedValue({ ...project, status: 'archived' });
    findAccount.mockResolvedValue({
      id: project.account_id,
      account_name: 'Client',
      is_active: false,
    });

    await expect(
      service.setStatus(project.id, { status: 'active' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(updateProject).not.toHaveBeenCalled();
  });

  it("agrège les dépendances avant l'archivage", async () => {
    findProject.mockResolvedValue(project);
    listAssignments.mockResolvedValue([
      { project_id: project.id, commercial_id: 'commercial-1' },
      { project_id: project.id, commercial_id: 'commercial-2' },
    ]);
    countQualifiedLeads.mockResolvedValue(14);
    countQuotes.mockResolvedValue(5);
    countAppointments.mockResolvedValue(3);
    countPendingFollowUps.mockResolvedValue(2);

    await expect(service.archiveImpact(project.id)).resolves.toMatchObject({
      counts: {
        assignedCommercials: 2,
        qualifiedLeads: 14,
        quotes: 5,
        appointments: 3,
        pendingFollowUps: 2,
      },
    });
  });
});
