import { LeadStatus } from '../lead-status.enum';
import { LEAD_TRANSITIONS, isLegalLeadTransition } from './lead.transitions';

describe('LEAD_TRANSITIONS / isLegalLeadTransition', () => {
  it('autorise les transitions du premier cas depuis nouveau', () => {
    expect(
      isLegalLeadTransition(LeadStatus.NOUVEAU, LeadStatus.INTERESSE),
    ).toBe(true);
    expect(isLegalLeadTransition(LeadStatus.NOUVEAU, LeadStatus.PERDU)).toBe(
      true,
    );
    expect(
      isLegalLeadTransition(LeadStatus.NOUVEAU, LeadStatus.A_RECONTACTER),
    ).toBe(true);
  });

  it('rejette une transition non déclarée depuis nouveau', () => {
    expect(isLegalLeadTransition(LeadStatus.NOUVEAU, LeadStatus.ACQUIS)).toBe(
      false,
    );
  });

  it('autorise la création du devis depuis un lead intéressé', () => {
    expect(
      isLegalLeadTransition(LeadStatus.INTERESSE, LeadStatus.DEVIS_ENVOYE),
    ).toBe(true);
  });

  it('rejette toute transition depuis un statut non encore ouvert', () => {
    expect(
      isLegalLeadTransition(LeadStatus.A_RECONTACTER, LeadStatus.INTERESSE),
    ).toBe(false);
  });

  it('couvre tous les statuts de LeadStatus (exhaustivité)', () => {
    const couverts = Object.keys(LEAD_TRANSITIONS).sort();
    const attendus = Object.values(LeadStatus).sort();
    expect(couverts).toEqual(attendus);
  });
});
