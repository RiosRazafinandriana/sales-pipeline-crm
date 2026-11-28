import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateAdminProjectDto,
  SetAdminProjectCommercialsDto,
  UpdateAdminProjectDto,
} from './admin-project.dto';

const validPayload = {
  accountId: 'd6194d59-66df-4e49-8d7f-f7738a4cc487',
  name: 'Célébrations Voyages',
  slug: 'celebrations-voyages',
  callingMode: 'browser_recording',
  customFields: [
    {
      key: 'nombre_voyageurs',
      label: 'Nombre de voyageurs',
      type: 'number',
      required: true,
    },
  ],
};

async function errorsFor(payload: Record<string, unknown>) {
  return validate(plainToInstance(CreateAdminProjectDto, payload));
}

async function updateErrorsFor(payload: Record<string, unknown>) {
  return validate(plainToInstance(UpdateAdminProjectDto, payload));
}

describe('CreateAdminProjectDto', () => {
  it('accepte une configuration de champs personnalisés valide', async () => {
    await expect(errorsFor(validPayload)).resolves.toHaveLength(0);
  });

  it('accepte un projet sans champ personnalisé', async () => {
    const payload: Partial<typeof validPayload> = { ...validPayload };
    delete payload.customFields;
    await expect(errorsFor(payload)).resolves.toHaveLength(0);
  });

  it.each(['Nombre voyageurs', '1_voyageur', '_voyageur', 'voyageur-1'])(
    'refuse la clé technique invalide %s',
    async (key) => {
      const errors = await errorsFor({
        ...validPayload,
        customFields: [{ ...validPayload.customFields[0], key }],
      });
      expect(errors.some((error) => error.property === 'customFields')).toBe(
        true,
      );
    },
  );

  it('refuse les clés techniques dupliquées', async () => {
    const field = validPayload.customFields[0];
    const errors = await errorsFor({
      ...validPayload,
      customFields: [field, { ...field, label: 'Autre libellé' }],
    });
    expect(errors.some((error) => error.property === 'customFields')).toBe(
      true,
    );
  });

  it.each(['currency', '', null])(
    'refuse le type invalide %p',
    async (type) => {
      const errors = await errorsFor({
        ...validPayload,
        customFields: [{ ...validPayload.customFields[0], type }],
      });
      expect(errors.some((error) => error.property === 'customFields')).toBe(
        true,
      );
    },
  );

  it('refuse plus de vingt champs personnalisés', async () => {
    const errors = await errorsFor({
      ...validPayload,
      customFields: Array.from({ length: 21 }, (_, index) => ({
        ...validPayload.customFields[0],
        key: `champ_${index}`,
      })),
    });
    expect(errors.some((error) => error.property === 'customFields')).toBe(
      true,
    );
  });

  it('refuse pour le moment un champ facultatif', async () => {
    const errors = await errorsFor({
      ...validPayload,
      customFields: [{ ...validPayload.customFields[0], required: false }],
    });
    expect(errors.some((error) => error.property === 'customFields')).toBe(
      true,
    );
  });
});

describe('UpdateAdminProjectDto', () => {
  const customField = validPayload.customFields[0];

  it('accepte une liste ordonnée de champs personnalisés', async () => {
    await expect(
      updateErrorsFor({ customFields: [customField] }),
    ).resolves.toHaveLength(0);
  });

  it('accepte un champ hérité non typé pour le préserver', async () => {
    await expect(
      updateErrorsFor({
        customFields: [
          { ...customField, key: 'ancien', label: 'ancien', type: null },
        ],
      }),
    ).resolves.toHaveLength(0);
  });

  it('refuse les clés dupliquées lors de la modification', async () => {
    const errors = await updateErrorsFor({
      customFields: [customField, { ...customField, label: 'Autre' }],
    });
    expect(errors.some((error) => error.property === 'customFields')).toBe(
      true,
    );
  });

  it('refuse plus de vingt champs lors de la modification', async () => {
    const errors = await updateErrorsFor({
      customFields: Array.from({ length: 21 }, (_, index) => ({
        ...customField,
        key: `champ_${index}`,
      })),
    });
    expect(errors.some((error) => error.property === 'customFields')).toBe(
      true,
    );
  });
});

describe('SetAdminProjectCommercialsDto', () => {
  const commercialId = '3bba9903-5ea8-4be1-8896-69c61e064c66';

  async function assignmentErrors(commercialIds: unknown) {
    return validate(
      plainToInstance(SetAdminProjectCommercialsDto, { commercialIds }),
    );
  }

  it('accepte une liste vide ou composée d’UUID uniques', async () => {
    await expect(assignmentErrors([])).resolves.toHaveLength(0);
    await expect(assignmentErrors([commercialId])).resolves.toHaveLength(0);
  });

  it('refuse les doublons et les identifiants invalides', async () => {
    await expect(
      assignmentErrors([commercialId, commercialId]),
    ).resolves.not.toHaveLength(0);
    await expect(assignmentErrors(['commercial-1'])).resolves.not.toHaveLength(
      0,
    );
  });

  it('refuse plus de cent commerciaux', async () => {
    const ids = Array.from(
      { length: 101 },
      (_, index) =>
        `00000000-0000-4000-8000-${index.toString().padStart(12, '0')}`,
    );
    await expect(assignmentErrors(ids)).resolves.not.toHaveLength(0);
  });
});
