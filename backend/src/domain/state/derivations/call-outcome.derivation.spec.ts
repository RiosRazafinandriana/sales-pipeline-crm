import { StatutAppel } from '../../../interactions/interactions.constants';
import { LeadStatus } from '../lead-status.enum';
import {
  LEAD_TARGETS_BY_CALL_OUTCOME,
  leadTargetsForCallOutcome,
} from './call-outcome.derivation';

describe('leadTargetsForCallOutcome', () => {
  // Le lead a décroché : il se qualifie, se perd, ou demande un rappel.
  it('a_repondu -> trois cibles, choix requis en aval', () => {
    expect(leadTargetsForCallOutcome(StatutAppel.A_REPONDU)).toEqual([
      LeadStatus.INTERESSE,
      LeadStatus.PERDU,
      LeadStatus.A_RECONTACTER,
    ]);
  });

  it('nrp -> cible unique a_recontacter (sans réponse = à rappeler)', () => {
    expect(leadTargetsForCallOutcome(StatutAppel.NRP)).toEqual([
      LeadStatus.A_RECONTACTER,
    ]);
  });

  it('non_attribué -> aucune cible', () => {
    expect(leadTargetsForCallOutcome(StatutAppel.NON_ATTRIBUE)).toEqual([]);
  });

  it('couvre toutes les issues de StatutAppel (exhaustivité)', () => {
    const couverts = Object.keys(LEAD_TARGETS_BY_CALL_OUTCOME).sort();
    const attendus = Object.values(StatutAppel).sort();
    expect(couverts).toEqual(attendus);
  });
});
