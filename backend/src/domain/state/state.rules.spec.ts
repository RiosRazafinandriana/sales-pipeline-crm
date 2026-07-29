import { StatutDevis } from '../../devis/quotes/quote.constants';
import { StatutAppel } from '../../interactions/interactions.constants';
import { LeadStatus } from './lead-status.enum';
import {
  assertLeadTransition,
  resolveLeadTarget,
  resolveLeadTargetFromQuote,
  resolveRecontactDate,
} from './state.rules';
import {
  IllegalTransitionError,
  InvalidOutcomeChoiceError,
  InvalidRecontactDateError,
  MissingOutcomeChoiceError,
  MissingRecontactDateError,
  UnexpectedRecontactDateError,
} from './state.errors';

// Horloge figée : la règle « date à venir » reçoit `now` en paramètre, donc
// aucun mock d'horloge n'est nécessaire.
const NOW = new Date('2026-07-27T10:00:00Z');
const FUTUR = '2026-07-30T09:00:00Z';
const PASSE = '2026-07-20T09:00:00Z';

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

describe('resolveLeadTargetFromQuote', () => {
  // Toutes les entrées sont aujourd'hui en cardinalité 1 : la cible est imposée,
  // le commercial n'a rien à arbitrer.
  it('brouillon -> devis_a_envoyer', () => {
    expect(resolveLeadTargetFromQuote(StatutDevis.BROUILLON)).toBe(
      LeadStatus.DEVIS_A_ENVOYER,
    );
  });

  it('envoyé -> devis_envoyé', () => {
    expect(resolveLeadTargetFromQuote(StatutDevis.ENVOYE)).toBe(
      LeadStatus.DEVIS_ENVOYE,
    );
  });

  it('a_relancer -> a_relancer', () => {
    expect(resolveLeadTargetFromQuote(StatutDevis.A_RELANCER)).toBe(
      LeadStatus.A_RELANCER,
    );
  });

  // Statuts terminaux du devis pas encore câblés : le lead ne bouge pas tant
  // que les cibles acquis/perdu ne sont pas ouvertes dans les transitions.
  it('signé et refusé ne dérivent encore vers rien', () => {
    expect(resolveLeadTargetFromQuote(StatutDevis.SIGNE)).toBeNull();
    expect(resolveLeadTargetFromQuote(StatutDevis.REFUSE)).toBeNull();
  });

  it('choix incohérent avec le statut du devis -> InvalidOutcomeChoiceError', () => {
    expect(() =>
      resolveLeadTargetFromQuote(StatutDevis.BROUILLON, LeadStatus.ACQUIS),
    ).toThrow(InvalidOutcomeChoiceError);
  });

  // Filet pour un statut arrivé de la base sans entrée dans la table de
  // dérivation : aucune cible, donc aucun changement de statut du lead.
  it('statut hors table -> null', () => {
    expect(resolveLeadTargetFromQuote('signé' as StatutDevis)).toBeNull();
  });
});

describe('resolveRecontactDate', () => {
  // Voie MANUELLE (kanban) : `outcome` absent. Le geste est explicite, il doit
  // fixer le moment du rappel.
  describe('passage manuel en a_recontacter', () => {
    it('avec une date future -> la date', () => {
      expect(
        resolveRecontactDate({
          target: LeadStatus.A_RECONTACTER,
          date: FUTUR,
          now: NOW,
        }),
      ).toBe(FUTUR);
    });

    it('sans date -> MissingRecontactDateError', () => {
      expect(() =>
        resolveRecontactDate({ target: LeadStatus.A_RECONTACTER, now: NOW }),
      ).toThrow(MissingRecontactDateError);
    });

    it('date passée -> InvalidRecontactDateError', () => {
      expect(() =>
        resolveRecontactDate({
          target: LeadStatus.A_RECONTACTER,
          date: PASSE,
          now: NOW,
        }),
      ).toThrow(InvalidRecontactDateError);
    });

    it('date inexploitable -> InvalidRecontactDateError', () => {
      expect(() =>
        resolveRecontactDate({
          target: LeadStatus.A_RECONTACTER,
          date: 'pas-une-date',
          now: NOW,
        }),
      ).toThrow(InvalidRecontactDateError);
    });
  });

  // Voie EXPLICITE par l'appel : le lead a décroché et demandé un rappel.
  describe('a_repondu + cible a_recontacter', () => {
    it('avec une date future -> la date', () => {
      expect(
        resolveRecontactDate({
          target: LeadStatus.A_RECONTACTER,
          outcome: StatutAppel.A_REPONDU,
          date: FUTUR,
          now: NOW,
        }),
      ).toBe(FUTUR);
    });

    it('sans date -> MissingRecontactDateError', () => {
      expect(() =>
        resolveRecontactDate({
          target: LeadStatus.A_RECONTACTER,
          outcome: StatutAppel.A_REPONDU,
          now: NOW,
        }),
      ).toThrow(MissingRecontactDateError);
    });
  });

  // Voie AUTOMATIQUE : personne n'a donné de moment, donc pas de rappel.
  describe('nrp (bascule automatique)', () => {
    it('sans date -> null', () => {
      expect(
        resolveRecontactDate({
          target: LeadStatus.A_RECONTACTER,
          outcome: StatutAppel.NRP,
          now: NOW,
        }),
      ).toBeNull();
    });

    it('avec une date -> UnexpectedRecontactDateError', () => {
      expect(() =>
        resolveRecontactDate({
          target: LeadStatus.A_RECONTACTER,
          outcome: StatutAppel.NRP,
          date: FUTUR,
          now: NOW,
        }),
      ).toThrow(UnexpectedRecontactDateError);
    });
  });

  describe('cibles qui n’attendent aucune échéance', () => {
    it('cible intéressé sans date -> null', () => {
      expect(
        resolveRecontactDate({ target: LeadStatus.INTERESSE, now: NOW }),
      ).toBeNull();
    });

    it('cible intéressé avec une date -> UnexpectedRecontactDateError', () => {
      expect(() =>
        resolveRecontactDate({
          target: LeadStatus.INTERESSE,
          date: FUTUR,
          now: NOW,
        }),
      ).toThrow(UnexpectedRecontactDateError);
    });

    it('cible nulle (non_attribué) avec une date -> UnexpectedRecontactDateError', () => {
      expect(() =>
        resolveRecontactDate({
          target: null,
          outcome: StatutAppel.NON_ATTRIBUE,
          date: FUTUR,
          now: NOW,
        }),
      ).toThrow(UnexpectedRecontactDateError);
    });
  });
});
