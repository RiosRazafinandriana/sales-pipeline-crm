import { StatutAppel } from '../../interactions/interactions.constants';
import { LeadStatus } from './lead-status.enum';
import { assertLeadTransition, resolveLeadTarget } from './state.rules';
import {
  IllegalTransitionError,
  InvalidOutcomeChoiceError,
  MissingOutcomeChoiceError,
} from './state.errors';

describe('assertLeadTransition', () => {
  it('ne lève pas pour une transition légale', () => {
    expect(() =>
      assertLeadTransition(LeadStatus.NOUVEAU, LeadStatus.INTERESSE),
    ).not.toThrow();
  });

  it('lève IllegalTransitionError pour une transition illégale', () => {
    expect(() =>
      assertLeadTransition(LeadStatus.NOUVEAU, LeadStatus.ACQUIS),
    ).toThrow(IllegalTransitionError);
  });
});

describe('resolveLeadTarget', () => {
  describe('a_repondu (trois cibles, choix requis)', () => {
    it('sans choix -> MissingOutcomeChoiceError', () => {
      expect(() => resolveLeadTarget(StatutAppel.A_REPONDU)).toThrow(
        MissingOutcomeChoiceError,
      );
    });

    it('choix intéressé -> intéressé', () => {
      expect(
        resolveLeadTarget(StatutAppel.A_REPONDU, LeadStatus.INTERESSE),
      ).toBe(LeadStatus.INTERESSE);
    });

    it('choix perdu -> perdu', () => {
      expect(resolveLeadTarget(StatutAppel.A_REPONDU, LeadStatus.PERDU)).toBe(
        LeadStatus.PERDU,
      );
    });

    // Le lead a décroché et demandé un rappel : c'est ici que passe la demande
    // explicite, l'interaction `rappel` portant la date en aval.
    it('choix a_recontacter -> a_recontacter', () => {
      expect(
        resolveLeadTarget(StatutAppel.A_REPONDU, LeadStatus.A_RECONTACTER),
      ).toBe(LeadStatus.A_RECONTACTER);
    });

    it('choix hors des cibles autorisées -> InvalidOutcomeChoiceError', () => {
      expect(() =>
        resolveLeadTarget(StatutAppel.A_REPONDU, LeadStatus.DEVIS_ENVOYE),
      ).toThrow(InvalidOutcomeChoiceError);
    });
  });

  describe('nrp (cible unique, déterministe)', () => {
    it('sans choix -> a_recontacter', () => {
      expect(resolveLeadTarget(StatutAppel.NRP)).toBe(LeadStatus.A_RECONTACTER);
    });

    it('choix cohérent -> a_recontacter', () => {
      expect(resolveLeadTarget(StatutAppel.NRP, LeadStatus.A_RECONTACTER)).toBe(
        LeadStatus.A_RECONTACTER,
      );
    });

    it('choix incohérent -> InvalidOutcomeChoiceError', () => {
      expect(() =>
        resolveLeadTarget(StatutAppel.NRP, LeadStatus.INTERESSE),
      ).toThrow(InvalidOutcomeChoiceError);
    });
  });

  describe('issues sans changement de statut', () => {
    it('non_attribué -> null', () => {
      expect(resolveLeadTarget(StatutAppel.NON_ATTRIBUE)).toBeNull();
    });

    it('non_attribué avec un choix -> InvalidOutcomeChoiceError', () => {
      expect(() =>
        resolveLeadTarget(StatutAppel.NON_ATTRIBUE, LeadStatus.INTERESSE),
      ).toThrow(InvalidOutcomeChoiceError);
    });
  });
});
