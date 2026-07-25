import { StatutAppel } from '../../../interactions/interactions.constants';
import { LeadStatus } from '../lead-status.enum';
import {
  LEAD_TARGETS_BY_CALL_OUTCOME,
  leadTargetsForCallOutcome,
} from './call-outcome.derivation';

describe('leadTargetsForCallOutcome', () => {
  it('a_repondu -> deux cibles (intéressé | perdu), choix requis en aval', () => {
    expect(leadTargetsForCallOutcome(StatutAppel.A_REPONDU)).toEqual([
      LeadStatus.INTERESSE,
      LeadStatus.PERDU,
    ]);
  });

  it('a_recontacter -> cible unique a_recontacter (englobe la messagerie)', () => {
    expect(leadTargetsForCallOutcome(StatutAppel.A_RECONTACTER)).toEqual([
      LeadStatus.A_RECONTACTER,
    ]);
  });

  it('nrp -> aucune cible', () => {
    expect(leadTargetsForCallOutcome(StatutAppel.NRP)).toEqual([]);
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
