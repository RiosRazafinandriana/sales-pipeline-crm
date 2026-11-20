import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateAdminProjectDto } from './admin-project.dto';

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
