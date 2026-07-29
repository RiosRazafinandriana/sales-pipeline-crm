import {
  BadRequestException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/interfaces/jwt-payload.interface';
import { StatutDevis } from '../../devis/quotes/quote.constants';
import { StatutAppel } from '../../interactions/interactions.constants';
import { InteractionRow } from '../../interactions/interactions.repository';
import { LeadLifecycleService } from './lead-lifecycle.service';
import { LeadStatus } from './lead-status.enum';
import { StateWritePlan, StateWriteResult } from './state-writer';

const ACTOR: AuthenticatedUser = { id: 'commercial-1', email: 'c@x.com' };
const LEAD_ID = 'lead-1';

// Loin dans le futur : la règle « date à venir » est évaluée avec l'horloge
// réelle depuis l'orchestrateur, on évite donc toute date sensible au temps.
const FUTUR = '2099-01-15T09:30:00.000Z';
const PASSE = '2020-01-15T09:30:00.000Z';

function appelRow(statut: StatutAppel): InteractionRow {
  return {
    qualified_lead_id: LEAD_ID,
    commercial_id: ACTOR.id,
    type: 'appel',
    auteur_type: 'commercial',
    canal: null,
    contenu: null,
    duree_appel: 30,
    statut_communication: statut,
    recontact_date: null,
  };
}

describe('LeadLifecycleService', () => {
  let reader: { getStatus: jest.Mock; hasAppel: jest.Mock };
  let writer: { apply: jest.Mock };
  let service: LeadLifecycleService;
  let lastPlan: StateWritePlan | undefined;

  const EMPTY_RESULT: StateWriteResult = { lead: null, interactions: [] };

  beforeEach(() => {
    lastPlan = undefined;
    reader = {
      getStatus: jest.fn(),
      hasAppel: jest.fn().mockResolvedValue(true),
    };
    writer = {
      apply: jest.fn((plan: StateWritePlan) => {
        lastPlan = plan;
        return Promise.resolve(EMPTY_RESULT);
      }),
    };
    service = new LeadLifecycleService(reader as any, writer);
  });

  const types = () => lastPlan?.interactions.map((i) => i.type);

  // Raccourcis par source, pour que chaque test reste lisible.
  const manuel = (target: LeadStatus, recontactDate?: string) =>
    service.apply({
      leadId: LEAD_ID,
      event: { source: 'manuel', target },
      actor: ACTOR,
      recontactDate,
    });

  const surAppel = (
    outcome: StatutAppel,
    opts: { chosenLeadStatus?: LeadStatus; recontactDate?: string } = {},
  ) =>
    service.apply({
      leadId: LEAD_ID,
      event: { source: 'appel', outcome },
      actor: ACTOR,
      interactions: [appelRow(outcome)],
      ...opts,
    });

  const surDevis = (status: StatutDevis, chosenLeadStatus?: LeadStatus) =>
    service.apply({
      leadId: LEAD_ID,
      event: { source: 'devis', status },
      actor: ACTOR,
      chosenLeadStatus,
    });

  describe('événement manuel (kanban)', () => {
    it('applique une transition légale et trace un audit', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.NOUVEAU);

      const res = await manuel(LeadStatus.INTERESSE);

      expect(res.changed).toBe(true);
      expect(res.rescheduled).toBe(false);
      expect(lastPlan?.leadUpdate).toEqual({
        leadId: LEAD_ID,
        newStatus: LeadStatus.INTERESSE,
      });
      expect(lastPlan?.interactions).toHaveLength(1);
      expect(lastPlan?.interactions[0]).toMatchObject({
        type: 'changement_statut',
        auteur_type: 'commercial',
        contenu: 'nouveau → intéressé',
        recontact_date: null,
      });
    });

    it('no-op si le lead est déjà au statut cible (aucune écriture)', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.INTERESSE);

      const res = await manuel(LeadStatus.INTERESSE);

      expect(res.changed).toBe(false);
      expect(res.rescheduled).toBe(false);
      expect(writer.apply).not.toHaveBeenCalled();
    });

    it('rejette une transition illégale en 422 sans écrire', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.NOUVEAU);

      await expect(manuel(LeadStatus.ACQUIS)).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
      expect(writer.apply).not.toHaveBeenCalled();
    });

    it('404 si le lead est introuvable', async () => {
      reader.getStatus.mockResolvedValue(null);

      await expect(manuel(LeadStatus.INTERESSE)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    // Voie manuelle : le lead a demandé un rappel, le commercial fixe la date.
    it('entrée manuelle en a_recontacter : update + audit + rappel daté', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.NOUVEAU);

      const res = await manuel(LeadStatus.A_RECONTACTER, FUTUR);

      expect(res.changed).toBe(true);
      expect(res.rescheduled).toBe(true);
      expect(lastPlan?.leadUpdate?.newStatus).toBe(LeadStatus.A_RECONTACTER);
      expect(types()).toEqual(['changement_statut', 'rappel']);
      expect(lastPlan?.interactions[1]).toMatchObject({
        type: 'rappel',
        recontact_date: FUTUR,
        statut_communication: null,
      });
    });

    it('entrée manuelle en a_recontacter sans date : 400, aucune écriture', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.NOUVEAU);

      await expect(manuel(LeadStatus.A_RECONTACTER)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(writer.apply).not.toHaveBeenCalled();
    });

    it('date dans le passé : 400, aucune écriture', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.NOUVEAU);

      await expect(
        manuel(LeadStatus.A_RECONTACTER, PASSE),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(writer.apply).not.toHaveBeenCalled();
    });

    it('date fournie sur une autre cible : 400, aucune écriture', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.NOUVEAU);

      await expect(manuel(LeadStatus.INTERESSE, FUTUR)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(writer.apply).not.toHaveBeenCalled();
    });

    // Précondition : on ne programme pas un rappel pour quelqu'un qu'on n'a
    // jamais essayé de joindre.
    it('sans appel préalable : 422, aucune écriture', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.NOUVEAU);
      reader.hasAppel.mockResolvedValue(false);

      await expect(
        manuel(LeadStatus.A_RECONTACTER, FUTUR),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(writer.apply).not.toHaveBeenCalled();
    });

    // Replanification : le statut ne bouge pas, seule l'échéance est reposée.
    it('lead déjà a_recontacter : rappel seul, ni update ni audit', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.A_RECONTACTER);

      const res = await manuel(LeadStatus.A_RECONTACTER, FUTUR);

      expect(res.changed).toBe(false);
      expect(res.rescheduled).toBe(true);
      expect(lastPlan?.leadUpdate).toBeUndefined();
      expect(types()).toEqual(['rappel']);
      expect(lastPlan?.interactions[0].recontact_date).toBe(FUTUR);
    });

    // Non-retour : une fois `intéressé`, le lead part vers le flux devis.
    it('refuse le retour manuel de intéressé vers a_recontacter en 422', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.INTERESSE);

      await expect(
        manuel(LeadStatus.A_RECONTACTER, FUTUR),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(writer.apply).not.toHaveBeenCalled();
    });
  });

  describe('événement appel', () => {
    it('nrp depuis nouveau : appel + update vers a_recontacter + audit', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.NOUVEAU);

      const res = await surAppel(StatutAppel.NRP);

      expect(res.changed).toBe(true);
      expect(res.rescheduled).toBe(false);
      expect(lastPlan?.leadUpdate?.newStatus).toBe(LeadStatus.A_RECONTACTER);
      expect(types()).toEqual(['appel', 'changement_statut']);
    });

    // Bascule automatique : personne n'a donné de moment, donc pas de rappel.
    it('nrp avec une date : 400, aucune écriture', async () => {
      await expect(
        surAppel(StatutAppel.NRP, { recontactDate: FUTUR }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(writer.apply).not.toHaveBeenCalled();
    });

    // La boucle : le lead déjà en file ne décroche toujours pas.
    it('nrp sur un lead déjà a_recontacter : appel tracé sans audit', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.A_RECONTACTER);

      const res = await surAppel(StatutAppel.NRP);

      expect(res.changed).toBe(false);
      expect(res.rescheduled).toBe(false);
      expect(lastPlan?.leadUpdate).toBeUndefined();
      expect(types()).toEqual(['appel']);
    });

    it('a_repondu sans choix : 400, aucune écriture', async () => {
      await expect(surAppel(StatutAppel.A_REPONDU)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(writer.apply).not.toHaveBeenCalled();
    });

    it('a_repondu + choix intéressé depuis nouveau : update vers intéressé', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.NOUVEAU);

      const res = await surAppel(StatutAppel.A_REPONDU, {
        chosenLeadStatus: LeadStatus.INTERESSE,
      });

      expect(res.changed).toBe(true);
      expect(lastPlan?.leadUpdate?.newStatus).toBe(LeadStatus.INTERESSE);
      expect(lastPlan?.interactions[1]).toMatchObject({
        type: 'changement_statut',
        contenu: 'nouveau → intéressé',
      });
    });

    // Le cas central du modèle : le lead décroche et demande un rappel.
    // L'interaction `rappel` fait le lien entre l'appel et le statut du lead.
    it('a_repondu + a_recontacter + date : appel + audit + rappel', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.NOUVEAU);

      const res = await surAppel(StatutAppel.A_REPONDU, {
        chosenLeadStatus: LeadStatus.A_RECONTACTER,
        recontactDate: FUTUR,
      });

      expect(res.changed).toBe(true);
      expect(res.rescheduled).toBe(true);
      expect(lastPlan?.leadUpdate?.newStatus).toBe(LeadStatus.A_RECONTACTER);
      expect(types()).toEqual(['appel', 'changement_statut', 'rappel']);
      expect(lastPlan?.interactions[2].recontact_date).toBe(FUTUR);
    });

    // L'appel EST la tentative de contact : aucun appel préalable n'est exigé,
    // même si le lead n'en a jamais eu.
    it('a_repondu + a_recontacter sur un lead jamais appelé : accepté', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.NOUVEAU);
      reader.hasAppel.mockResolvedValue(false);

      const res = await surAppel(StatutAppel.A_REPONDU, {
        chosenLeadStatus: LeadStatus.A_RECONTACTER,
        recontactDate: FUTUR,
      });

      expect(res.rescheduled).toBe(true);
      expect(reader.hasAppel).not.toHaveBeenCalled();
      expect(types()).toEqual(['appel', 'changement_statut', 'rappel']);
    });

    it('a_repondu + a_recontacter sans date : 400, aucune écriture', async () => {
      await expect(
        surAppel(StatutAppel.A_REPONDU, {
          chosenLeadStatus: LeadStatus.A_RECONTACTER,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(writer.apply).not.toHaveBeenCalled();
    });

    // Le lead rappelé décroche et redemande un report : statut inchangé, mais
    // une nouvelle échéance est posée.
    it('a_repondu + a_recontacter sur un lead déjà en file : appel + rappel', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.A_RECONTACTER);

      const res = await surAppel(StatutAppel.A_REPONDU, {
        chosenLeadStatus: LeadStatus.A_RECONTACTER,
        recontactDate: FUTUR,
      });

      expect(res.changed).toBe(false);
      expect(res.rescheduled).toBe(true);
      expect(lastPlan?.leadUpdate).toBeUndefined();
      expect(types()).toEqual(['appel', 'rappel']);
    });

    // Sortie de boucle : le lead rappelé décroche et se qualifie.
    it('a_repondu + choix intéressé depuis a_recontacter : sortie de boucle', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.A_RECONTACTER);

      const res = await surAppel(StatutAppel.A_REPONDU, {
        chosenLeadStatus: LeadStatus.INTERESSE,
      });

      expect(res.changed).toBe(true);
      expect(lastPlan?.leadUpdate?.newStatus).toBe(LeadStatus.INTERESSE);
      expect(lastPlan?.interactions[1]).toMatchObject({
        type: 'changement_statut',
        contenu: 'a_recontacter → intéressé',
      });
    });

    it("choix incohérent avec l'issue : 400", async () => {
      await expect(
        surAppel(StatutAppel.A_REPONDU, {
          chosenLeadStatus: LeadStatus.DEVIS_ENVOYE,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it("non_attribué : insère seulement l'appel, aucune lecture de statut", async () => {
      const res = await surAppel(StatutAppel.NON_ATTRIBUE);

      expect(res.changed).toBe(false);
      expect(res.rescheduled).toBe(false);
      expect(reader.getStatus).not.toHaveBeenCalled();
      expect(lastPlan?.leadUpdate).toBeUndefined();
      expect(types()).toEqual(['appel']);
    });
  });

  describe('événement devis', () => {
    // Le chemin réel de la création de devis : le brouillon vient d'être généré
    // depuis la colonne « Préparer le devis ».
    it('brouillon depuis intéressé : update vers devis_a_envoyer + audit', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.INTERESSE);

      const res = await surDevis(StatutDevis.BROUILLON);

      expect(res.changed).toBe(true);
      expect(res.rescheduled).toBe(false);
      expect(lastPlan?.leadUpdate?.newStatus).toBe(LeadStatus.DEVIS_A_ENVOYER);
      expect(types()).toEqual(['changement_statut']);
      expect(lastPlan?.interactions[0]).toMatchObject({
        contenu: 'intéressé → devis_a_envoyer',
        recontact_date: null,
      });
    });

    it('brouillon depuis nouveau : 422, aucune écriture', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.NOUVEAU);

      await expect(surDevis(StatutDevis.BROUILLON)).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
      expect(writer.apply).not.toHaveBeenCalled();
    });

    it('lead déjà devis_a_envoyer : no-op, aucune écriture', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.DEVIS_A_ENVOYER);

      const res = await surDevis(StatutDevis.BROUILLON);

      expect(res.changed).toBe(false);
      expect(writer.apply).not.toHaveBeenCalled();
    });

    // Relance du devis : le lead suit, sans aucune échéance de rappel.
    it('a_relancer depuis devis_envoyé : update vers a_relancer', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.DEVIS_ENVOYE);

      const res = await surDevis(StatutDevis.A_RELANCER);

      expect(res.changed).toBe(true);
      expect(res.rescheduled).toBe(false);
      expect(lastPlan?.leadUpdate?.newStatus).toBe(LeadStatus.A_RELANCER);
    });

    // Statut de devis sans cible : on ne lit même pas le statut courant.
    it('signé : aucun changement, aucune lecture de statut', async () => {
      const res = await surDevis(StatutDevis.SIGNE);

      expect(res.changed).toBe(false);
      expect(reader.getStatus).not.toHaveBeenCalled();
      expect(writer.apply).not.toHaveBeenCalled();
    });

    it('choix incohérent avec le statut du devis : 400', async () => {
      await expect(
        surDevis(StatutDevis.BROUILLON, LeadStatus.ACQUIS),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(writer.apply).not.toHaveBeenCalled();
    });
  });
});
