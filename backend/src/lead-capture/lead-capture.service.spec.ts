import {
  BadRequestException,
  HttpStatus,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { LeadCaptureService } from './lead-capture.service';

describe('LeadCaptureService', () => {
  const dto = {
    source: ' landing-page ',
    fullName: ' Ada Lovelace ',
    email: ' ADA@EXAMPLE.COM ',
    phone: ' +261 34 00 000 00 ',
    score: 72,
    customFields: {
      destination: ' Madagascar ',
      voyageurs: 4,
      flexible: false,
    },
  };

  function setup(
    project: { id: string; customFields: Record<string, unknown> } | null = {
      id: 'project-id',
      customFields: { destination: '', voyageurs: null, flexible: null },
    },
  ) {
    const repository = {
      findActiveProjectBySlug: jest.fn().mockResolvedValue(project),
      create: jest.fn().mockResolvedValue('lead-id'),
    };

    return {
      repository,
      service: new LeadCaptureService(repository as never),
    };
  }

  it('valide, qualifie et crée un lead dans le projet résolu par slug', async () => {
    const context = setup();

    await expect(
      context.service.capture('CVM', dto, {
        ip: '203.0.113.10',
        userAgent: 'Jest',
      }),
    ).resolves.toEqual({ accepted: true, leadId: 'lead-id' });

    expect(context.repository.findActiveProjectBySlug).toHaveBeenCalledWith(
      'cvm',
    );
    expect(context.repository.create).toHaveBeenCalledWith({
      projectId: 'project-id',
      source: 'landing-page',
      fullName: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '+261 34 00 000 00',
      scoring: 72,
      qualificationLead: 'chaud',
      customFields: {
        destination: 'Madagascar',
        voyageurs: 4,
        flexible: false,
      },
    });
  });

  it('refuse un projet inexistant ou archivé', async () => {
    const context = setup(null);

    await expect(
      context.service.capture('projet-archive', dto, {
        ip: '203.0.113.11',
        userAgent: 'Jest',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(context.repository.create).not.toHaveBeenCalled();
  });

  it('refuse les champs personnalisés manquants', async () => {
    const context = setup();

    await expect(
      context.service.capture(
        'cvm',
        {
          ...dto,
          customFields: { destination: 'Madagascar', voyageurs: 4 },
        },
        { ip: '203.0.113.12', userAgent: 'Jest' },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(context.repository.create).not.toHaveBeenCalled();
  });

  it('refuse les champs personnalisés inconnus', async () => {
    const context = setup();

    await expect(
      context.service.capture(
        'cvm',
        {
          ...dto,
          customFields: { ...dto.customFields, budget_secret: 2_000 },
        },
        { ip: '203.0.113.13', userAgent: 'Jest' },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(context.repository.create).not.toHaveBeenCalled();
  });

  it.each([null, '', '   ', { nested: true }, ['tableau']])(
    'refuse une valeur personnalisée vide ou complexe',
    async (invalidValue) => {
      const context = setup();

      await expect(
        context.service.capture(
          'cvm',
          {
            ...dto,
            customFields: { ...dto.customFields, destination: invalidValue },
          },
          { ip: '203.0.113.14', userAgent: 'Jest' },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(context.repository.create).not.toHaveBeenCalled();
    },
  );

  it('accepte les valeurs personnalisées 0 et false', async () => {
    const context = setup({
      id: 'project-id',
      customFields: { voyageurs: null, flexible: null },
    });

    await expect(
      context.service.capture(
        'cvm',
        { ...dto, customFields: { voyageurs: 0, flexible: false } },
        { ip: '203.0.113.15', userAgent: 'Jest' },
      ),
    ).resolves.toEqual({ accepted: true, leadId: 'lead-id' });
  });

  it('valide et normalise chaque type configuré par le projet', async () => {
    const context = setup({
      id: 'project-id',
      customFields: {
        destination: {
          label: 'Destination',
          type: 'text',
          required: true,
          position: 0,
        },
        voyageurs: {
          label: 'Nombre de voyageurs',
          type: 'number',
          required: true,
          position: 1,
        },
        flexible: {
          label: 'Dates flexibles',
          type: 'boolean',
          required: true,
          position: 2,
        },
        depart: {
          label: 'Date de départ',
          type: 'date',
          required: true,
          position: 3,
        },
      },
    });

    await context.service.capture(
      'cvm',
      {
        ...dto,
        customFields: {
          destination: ' Madagascar ',
          voyageurs: 4,
          flexible: false,
          depart: ' 2028-02-29 ',
        },
      },
      { ip: '203.0.113.17', userAgent: 'Jest' },
    );

    expect(context.repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        customFields: {
          destination: 'Madagascar',
          voyageurs: 4,
          flexible: false,
          depart: '2028-02-29',
        },
      }),
    );
  });

  it.each([
    ['text', 12, 'doit être un texte non vide'],
    ['number', '12', 'doit être un nombre'],
    ['boolean', 'true', 'doit être un booléen'],
    ['date', '12/05/2027', 'YYYY-MM-DD'],
  ])(
    'refuse une valeur incompatible avec le type %s',
    async (type, value, expectedMessage) => {
      const context = setup({
        id: 'project-id',
        customFields: {
          test: {
            label: 'Champ test',
            type,
            required: true,
            position: 0,
          },
        },
      });

      await expect(
        context.service.capture(
          'cvm',
          { ...dto, customFields: { test: value } },
          { ip: '203.0.113.18', userAgent: 'Jest' },
        ),
      ).rejects.toThrow(expectedMessage);
      expect(context.repository.create).not.toHaveBeenCalled();
    },
  );

  it.each(['2027-02-29', '2027-02-30', '2027-13-01', '2027-00-10'])(
    'refuse la date calendaire invalide %s',
    async (value) => {
      const context = setup({
        id: 'project-id',
        customFields: {
          depart: {
            label: 'Date de départ',
            type: 'date',
            required: true,
            position: 0,
          },
        },
      });

      await expect(
        context.service.capture(
          'cvm',
          { ...dto, customFields: { depart: value } },
          { ip: '203.0.113.19', userAgent: 'Jest' },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it('autorise l’absence d’un champ configuré comme facultatif', async () => {
    const context = setup({
      id: 'project-id',
      customFields: {
        destination: {
          label: 'Destination',
          type: 'text',
          required: true,
          position: 0,
        },
        commentaire: {
          label: 'Commentaire',
          type: 'text',
          required: false,
          position: 1,
        },
      },
    });

    await expect(
      context.service.capture(
        'cvm',
        { ...dto, customFields: { destination: 'Madagascar' } },
        { ip: '203.0.113.20', userAgent: 'Jest' },
      ),
    ).resolves.toEqual({ accepted: true, leadId: 'lead-id' });
    expect(context.repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ customFields: { destination: 'Madagascar' } }),
    );
  });

  it('refuse une configuration moderne mal formée', async () => {
    const context = setup({
      id: 'project-id',
      customFields: {
        budget: {
          label: 'Budget',
          type: 'number',
          required: true,
        },
      },
    });

    await expect(
      context.service.capture(
        'cvm',
        { ...dto, customFields: { budget: 2_000 } },
        { ip: '203.0.113.21', userAgent: 'Jest' },
      ),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
    expect(context.repository.create).not.toHaveBeenCalled();
  });

  it('conserve la limite de taille après normalisation', async () => {
    const context = setup({
      id: 'project-id',
      customFields: {
        commentaire: {
          label: 'Commentaire',
          type: 'text',
          required: true,
          position: 0,
        },
      },
    });

    await expect(
      context.service.capture(
        'cvm',
        { ...dto, customFields: { commentaire: 'x'.repeat(17 * 1024) } },
        { ip: '203.0.113.22', userAgent: 'Jest' },
      ),
    ).rejects.toThrow('dépassent la taille autorisée');
    expect(context.repository.create).not.toHaveBeenCalled();
  });

  it('limite les soumissions répétées depuis une même adresse IP', async () => {
    const context = setup({ id: 'project-id', customFields: {} });
    const requestContext = { ip: '203.0.113.16', userAgent: 'Jest' };
    const emptyCustomFieldsDto = { ...dto, customFields: {} };

    for (let attempt = 0; attempt < 60; attempt += 1) {
      await context.service.capture(
        'cvm',
        emptyCustomFieldsDto,
        requestContext,
      );
    }

    await expect(
      context.service.capture('cvm', emptyCustomFieldsDto, requestContext),
    ).rejects.toMatchObject({ status: HttpStatus.TOO_MANY_REQUESTS });
  });
});
