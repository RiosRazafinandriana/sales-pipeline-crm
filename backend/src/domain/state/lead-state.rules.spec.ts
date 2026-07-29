import { StatutDevis } from '../../devis/quotes/quote.constants';
import { StatutAppel } from '../../interactions/interactions.constants';
import { LeadStatus } from './lead-status.enum';
import {
  LEAD_RULES,
  LEAD_TRANSITIONS,
  assertLeadTransition,
  isLegalLeadTransition,
  resolveLeadEvent,
} from './lead-state.rules';
import type { LeadEvent } from './lead-state.rules';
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

function resolve(
  event: LeadEvent,
  opts: { chosen?: LeadStatus; date?: string } = {},
) {
  return resolveLeadEvent({
    event,
    chosen: opts.chosen,
    recontactDate: opts.date,
    now: NOW,
  });
}

const appel = (outcome: StatutAppel): LeadEvent => ({
  source: 'appel',
  outcome,
});
const devis = (status: StatutDevis): LeadEvent => ({ source: 'devis', status });
const manuel = (target: LeadStatus): LeadEvent => ({
  source: 'manuel',
  target,
});

describe('LEAD_RULES (table des règles)', () => {
  // La complétude est déjà garantie à la compilation par le type des clés ;
  // ce test protège contre une clé en trop ou une valeur d'enum retirée.
  it('couvre exactement manuel + toutes les issues d’appel + tous les statuts de devis', () => {
    const attendus = [
      'manuel',
      ...Object.values(StatutAppel).map((o) => `appel:${o}`),
      ...Object.values(StatutDevis).map((s) => `devis:${s}`),
    ].sort();

    expect(Object.keys(LEAD_RULES).sort()).toEqual(attendus);
  });

  // Cohérence entre les deux tables : une règle ne doit pas viser un statut
  // qu'aucune transition ne permet d'atteindre, sinon elle produit un 422
  // systématique. `manuel` est exclu : il vise tout, c'est la table des
  // transitions qui tranche.
  it('ne vise que des statuts atteignables par une transition', () => {
    const cibles = Object.entries(LEAD_RULES)
      .filter(([key]) => key !== 'manuel')
      .flatMap(([, rule]) => rule.targets);

    for (const cible of new Set(cibles)) {
      const atteignable = Object.values(LeadStatus).some((from) =>
        isLegalLeadTransition(from, cible),
      );
      expect({ cible, atteignable }).toEqual({ cible, atteignable: true });
    }
  });
});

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

  // Le flux devis ne redescend pas vers la prospection téléphonique.
  it('rejette le retour de devis_envoyé vers intéressé', () => {
    expect(
      isLegalLeadTransition(LeadStatus.DEVIS_ENVOYE, LeadStatus.INTERESSE),
    ).toBe(false);
  });

  // Seule sortie ouverte de devis_envoyé : la relance.
  it('autorise devis_envoyé -> a_relancer', () => {
    expect(
      isLegalLeadTransition(LeadStatus.DEVIS_ENVOYE, LeadStatus.A_RELANCER),
    ).toBe(true);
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

  // `a_repondu` est déclaré mais volontairement non câblé : aucune entrée,
  // aucune sortie. Ce test tombera le jour où on décidera de l'ouvrir.
  it('laisse a_repondu flottant (ni entrée ni sortie)', () => {
    expect(LEAD_TRANSITIONS[LeadStatus.A_REPONDU]).toEqual([]);

    const entrants = Object.values(LeadStatus).filter((from) =>
      isLegalLeadTransition(from, LeadStatus.A_REPONDU),
    );
    expect(entrants).toEqual([]);
  });

  it('couvre tous les statuts de LeadStatus (exhaustivité)', () => {
    expect(Object.keys(LEAD_TRANSITIONS).sort()).toEqual(
      Object.values(LeadStatus).sort(),
    );
  });
});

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

describe('resolveLeadEvent — cible, source appel', () => {
  describe('a_repondu (trois cibles, choix requis)', () => {
    it('sans choix -> MissingOutcomeChoiceError', () => {
      expect(() => resolve(appel(StatutAppel.A_REPONDU))).toThrow(
        MissingOutcomeChoiceError,
      );
    });

    it('choix intéressé -> intéressé', () => {
      expect(
        resolve(appel(StatutAppel.A_REPONDU), { chosen: LeadStatus.INTERESSE })
          .target,
      ).toBe(LeadStatus.INTERESSE);
    });

    it('choix perdu -> perdu', () => {
      expect(
        resolve(appel(StatutAppel.A_REPONDU), { chosen: LeadStatus.PERDU })
          .target,
      ).toBe(LeadStatus.PERDU);
    });

    // Le lead a décroché et demandé un rappel : c'est ici que passe la demande
    // explicite, l'interaction `rappel` portant la date en aval.
    it('choix a_recontacter -> a_recontacter', () => {
      expect(
        resolve(appel(StatutAppel.A_REPONDU), {
          chosen: LeadStatus.A_RECONTACTER,
          date: FUTUR,
        }).target,
      ).toBe(LeadStatus.A_RECONTACTER);
    });

    it('choix hors des cibles autorisées -> InvalidOutcomeChoiceError', () => {
      expect(() =>
        resolve(appel(StatutAppel.A_REPONDU), {
          chosen: LeadStatus.DEVIS_ENVOYE,
        }),
      ).toThrow(InvalidOutcomeChoiceError);
    });
  });

  describe('nrp (cible unique, déterministe)', () => {
    it('sans choix -> a_recontacter', () => {
      expect(resolve(appel(StatutAppel.NRP)).target).toBe(
        LeadStatus.A_RECONTACTER,
      );
    });

    it('choix cohérent -> a_recontacter', () => {
      expect(
        resolve(appel(StatutAppel.NRP), { chosen: LeadStatus.A_RECONTACTER })
          .target,
      ).toBe(LeadStatus.A_RECONTACTER);
    });

    it('choix incohérent -> InvalidOutcomeChoiceError', () => {
      expect(() =>
        resolve(appel(StatutAppel.NRP), { chosen: LeadStatus.INTERESSE }),
      ).toThrow(InvalidOutcomeChoiceError);
    });
  });

  describe('issues sans changement de statut', () => {
    it('non_attribué -> null', () => {
      expect(resolve(appel(StatutAppel.NON_ATTRIBUE)).target).toBeNull();
    });

    it('non_attribué avec un choix -> InvalidOutcomeChoiceError', () => {
      expect(() =>
        resolve(appel(StatutAppel.NON_ATTRIBUE), {
          chosen: LeadStatus.INTERESSE,
        }),
      ).toThrow(InvalidOutcomeChoiceError);
    });
  });
});

describe('resolveLeadEvent — cible, source devis', () => {
  // Les entrées câblées sont toutes en cardinalité 1 : la cible est imposée,
  // le commercial n'a rien à arbitrer.
  it('brouillon -> devis_a_envoyer', () => {
    expect(resolve(devis(StatutDevis.BROUILLON)).target).toBe(
      LeadStatus.DEVIS_A_ENVOYER,
    );
  });

  it('envoyé -> devis_envoyé', () => {
    expect(resolve(devis(StatutDevis.ENVOYE)).target).toBe(
      LeadStatus.DEVIS_ENVOYE,
    );
  });

  it('a_relancer -> a_relancer', () => {
    expect(resolve(devis(StatutDevis.A_RELANCER)).target).toBe(
      LeadStatus.A_RELANCER,
    );
  });

  it('choix incohérent avec le statut du devis -> InvalidOutcomeChoiceError', () => {
    expect(() =>
      resolve(devis(StatutDevis.BROUILLON), { chosen: LeadStatus.ACQUIS }),
    ).toThrow(InvalidOutcomeChoiceError);
  });

  // Statuts terminaux du devis pas encore câblés : le lead ne bouge pas.
  it('signé, refusé et payé ne dérivent encore vers rien', () => {
    expect(resolve(devis(StatutDevis.SIGNE)).target).toBeNull();
    expect(resolve(devis(StatutDevis.REFUSE)).target).toBeNull();
    expect(resolve(devis(StatutDevis.PAYE)).target).toBeNull();
  });
});

describe('resolveLeadEvent — cible, source manuelle', () => {
  // La cible d'un geste manuel est imposée par l'utilisateur ; la couche de
  // règles la laisse passer, c'est la table des transitions qui tranchera.
  it('laisse passer la cible demandée', () => {
    expect(resolve(manuel(LeadStatus.INTERESSE)).target).toBe(
      LeadStatus.INTERESSE,
    );
  });

  it('laisse même passer une cible qu’aucune transition n’ouvre', () => {
    expect(resolve(manuel(LeadStatus.ACQUIS)).target).toBe(LeadStatus.ACQUIS);
  });
});

describe('resolveLeadEvent — échéance de rappel', () => {
  // Voie MANUELLE (kanban) : le geste est explicite, il doit fixer le moment.
  describe('passage manuel en a_recontacter', () => {
    it('avec une date future -> la date', () => {
      expect(
        resolve(manuel(LeadStatus.A_RECONTACTER), { date: FUTUR })
          .recontactDate,
      ).toBe(FUTUR);
    });

    it('sans date -> MissingRecontactDateError', () => {
      expect(() => resolve(manuel(LeadStatus.A_RECONTACTER))).toThrow(
        MissingRecontactDateError,
      );
    });

    it('date passée -> InvalidRecontactDateError', () => {
      expect(() =>
        resolve(manuel(LeadStatus.A_RECONTACTER), { date: PASSE }),
      ).toThrow(InvalidRecontactDateError);
    });

    it('date inexploitable -> InvalidRecontactDateError', () => {
      expect(() =>
        resolve(manuel(LeadStatus.A_RECONTACTER), { date: 'pas-une-date' }),
      ).toThrow(InvalidRecontactDateError);
    });

    // Le rappel manuel suppose qu'on a déjà tenté de joindre le lead ; la
    // vérification demande une lecture, la règle se contente de l'exiger.
    it('exige un appel préalable', () => {
      expect(
        resolve(manuel(LeadStatus.A_RECONTACTER), { date: FUTUR })
          .requiresExistingCall,
      ).toBe(true);
    });
  });

  // Voie EXPLICITE par l'appel : le lead a décroché et demandé un rappel.
  describe('a_repondu + cible a_recontacter', () => {
    it('avec une date future -> la date', () => {
      expect(
        resolve(appel(StatutAppel.A_REPONDU), {
          chosen: LeadStatus.A_RECONTACTER,
          date: FUTUR,
        }).recontactDate,
      ).toBe(FUTUR);
    });

    it('sans date -> MissingRecontactDateError', () => {
      expect(() =>
        resolve(appel(StatutAppel.A_REPONDU), {
          chosen: LeadStatus.A_RECONTACTER,
        }),
      ).toThrow(MissingRecontactDateError);
    });

    // L'événement EST l'appel : aucun appel préalable n'est exigé.
    it('n’exige pas d’appel préalable', () => {
      expect(
        resolve(appel(StatutAppel.A_REPONDU), {
          chosen: LeadStatus.A_RECONTACTER,
          date: FUTUR,
        }).requiresExistingCall,
      ).toBe(false);
    });
  });

  // Voie AUTOMATIQUE : personne n'a donné de moment, donc pas de rappel.
  describe('nrp (bascule automatique)', () => {
    it('sans date -> null', () => {
      expect(resolve(appel(StatutAppel.NRP)).recontactDate).toBeNull();
    });

    it('avec une date -> UnexpectedRecontactDateError', () => {
      expect(() => resolve(appel(StatutAppel.NRP), { date: FUTUR })).toThrow(
        UnexpectedRecontactDateError,
      );
    });
  });

  describe('cibles qui n’attendent aucune échéance', () => {
    it('cible intéressé sans date -> null', () => {
      expect(resolve(manuel(LeadStatus.INTERESSE)).recontactDate).toBeNull();
    });

    it('cible intéressé avec une date -> UnexpectedRecontactDateError', () => {
      expect(() =>
        resolve(manuel(LeadStatus.INTERESSE), { date: FUTUR }),
      ).toThrow(UnexpectedRecontactDateError);
    });

    it('cible nulle (non_attribué) avec une date -> UnexpectedRecontactDateError', () => {
      expect(() =>
        resolve(appel(StatutAppel.NON_ATTRIBUE), { date: FUTUR }),
      ).toThrow(UnexpectedRecontactDateError);
    });

    it('événement devis avec une date -> UnexpectedRecontactDateError', () => {
      expect(() =>
        resolve(devis(StatutDevis.BROUILLON), { date: FUTUR }),
      ).toThrow(UnexpectedRecontactDateError);
    });
  });
});
