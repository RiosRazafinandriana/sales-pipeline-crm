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

  // Les statuts pilotés par le devis restent fermés (hors périmètre appel).
  it('rejette toute transition depuis un statut non encore ouvert', () => {
    expect(
      isLegalLeadTransition(LeadStatus.DEVIS_ENVOYE, LeadStatus.INTERESSE),
    ).toBe(false);
  });

  // Sorties de la boucle de rappel : un lead rappelé qui décroche se qualifie.
  it('autorise les sorties de a_recontacter vers intéressé et perdu', () => {
    expect(
      isLegalLeadTransition(LeadStatus.A_RECONTACTER, LeadStatus.INTERESSE),
    ).toBe(true);
    expect(
      isLegalLeadTransition(LeadStatus.A_RECONTACTER, LeadStatus.PERDU),
    ).toBe(true);
  });

  // Règle métier : `intéressé` est un point de non-retour (bascule vers le flux
  // devis, plus de prospection téléphonique). Verrouille les deux chemins, le
  // déplacement manuel du kanban comme la dérivation d'un appel.
  it('interdit le retour de intéressé vers a_recontacter (non-retour)', () => {
    expect(
      isLegalLeadTransition(LeadStatus.INTERESSE, LeadStatus.A_RECONTACTER),
    ).toBe(false);
  });

  it('couvre tous les statuts de LeadStatus (exhaustivité)', () => {
    const couverts = Object.keys(LEAD_TRANSITIONS).sort();
    const attendus = Object.values(LeadStatus).sort();
    expect(couverts).toEqual(attendus);
  });
});
