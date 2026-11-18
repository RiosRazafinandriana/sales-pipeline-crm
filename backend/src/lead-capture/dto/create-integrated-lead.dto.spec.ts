import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateIntegratedLeadDto } from './create-integrated-lead.dto';

const validPayload = {
  source: 'landing-page',
  fullName: 'Ada Lovelace',
  phone: '+261 34 00 000 00',
  email: 'ada@example.com',
  score: 60,
  customFields: {},
};

async function errorsFor(payload: Record<string, unknown>) {
  return validate(plainToInstance(CreateIntegratedLeadDto, payload));
}

describe('CreateIntegratedLeadDto', () => {
  it('accepte le contrat valide', async () => {
    await expect(errorsFor(validPayload)).resolves.toHaveLength(0);
  });

  it.each([-1, 101, 1.5, '60'])(
    'refuse le score invalide %p',
    async (score) => {
      const errors = await errorsFor({ ...validPayload, score });
      expect(errors.some((error) => error.property === 'score')).toBe(true);
    },
  );

  it.each(['fullName', 'phone', 'email', 'source'] as const)(
    'refuse le champ obligatoire %s lorsqu’il est vide',
    async (field) => {
      const errors = await errorsFor({ ...validPayload, [field]: '' });
      expect(errors.some((error) => error.property === field)).toBe(true);
    },
  );

  it('refuse un tableau à la place de customFields', async () => {
    const errors = await errorsFor({ ...validPayload, customFields: [] });
    expect(errors.some((error) => error.property === 'customFields')).toBe(
      true,
    );
  });
});
