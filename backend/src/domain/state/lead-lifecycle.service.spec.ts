import {
  BadRequestException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/interfaces/jwt-payload.interface';
import { StatutAppel } from '../../interactions/interactions.constants';
import { InteractionRow } from '../../interactions/interactions.repository';
import { LeadLifecycleService } from './lead-lifecycle.service';
import { LeadStatus } from './lead-status.enum';
import { StateWritePlan, StateWriteResult } from './state-writer';

const ACTOR: AuthenticatedUser = { id: 'commercial-1', email: 'c@x.com' };
const LEAD_ID = 'lead-1';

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
  let reader: { getStatus: jest.Mock };
  let writer: { apply: jest.Mock };
  let service: LeadLifecycleService;
  let lastPlan: StateWritePlan | undefined;

  const EMPTY_RESULT: StateWriteResult = { lead: null, interactions: [] };

  beforeEach(() => {
    lastPlan = undefined;
    reader = { getStatus: jest.fn() };
    writer = {
      apply: jest.fn((plan: StateWritePlan) => {
        lastPlan = plan;
        return Promise.resolve(EMPTY_RESULT);
      }),
    };
    service = new LeadLifecycleService(reader as any, writer as any);
  });

  describe('changeLeadStatus (kanban)', () => {
    it('applique une transition légale et trace un audit', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.NOUVEAU);

      const res = await service.changeLeadStatus(
        LEAD_ID,
        LeadStatus.INTERESSE,
        ACTOR,
      );

      expect(res.changed).toBe(true);
      expect(lastPlan?.leadUpdate).toEqual({
        leadId: LEAD_ID,
        newStatus: LeadStatus.INTERESSE,
      });
      expect(lastPlan?.interactions).toHaveLength(1);
      expect(lastPlan?.interactions[0]).toMatchObject({
        type: 'changement_statut',
        auteur_type: 'commercial',
        contenu: 'nouveau → intéressé',
      });
    });

    it('no-op si le lead est déjà au statut cible (aucune écriture)', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.INTERESSE);

      const res = await service.changeLeadStatus(
        LEAD_ID,
        LeadStatus.INTERESSE,
        ACTOR,
      );

      expect(res.changed).toBe(false);
      expect(writer.apply).not.toHaveBeenCalled();
    });

    it('rejette une transition illégale en 422 sans écrire', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.NOUVEAU);

      await expect(
        service.changeLeadStatus(LEAD_ID, LeadStatus.ACQUIS, ACTOR),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(writer.apply).not.toHaveBeenCalled();
    });

    it('404 si le lead est introuvable', async () => {
      reader.getStatus.mockResolvedValue(null);

      await expect(
        service.changeLeadStatus(LEAD_ID, LeadStatus.INTERESSE, ACTOR),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('recordCallOutcome (appel)', () => {
    it('non_attribué : insère seulement l\'appel, aucune lecture de statut ni update', async () => {
      const res = await service.recordCallOutcome({
        leadId: LEAD_ID,
        appel: appelRow(StatutAppel.NON_ATTRIBUE),
        outcome: StatutAppel.NON_ATTRIBUE,
        actor: ACTOR,
      });

      expect(res.changed).toBe(false);
      expect(reader.getStatus).not.toHaveBeenCalled();
      expect(lastPlan?.leadUpdate).toBeUndefined();
      expect(lastPlan?.interactions).toHaveLength(1);
      expect(lastPlan?.interactions[0].type).toBe('appel');
    });

    it('nrp depuis nouveau : appel + update + audit', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.NOUVEAU);

      const res = await service.recordCallOutcome({
        leadId: LEAD_ID,
        appel: appelRow(StatutAppel.NRP),
        outcome: StatutAppel.NRP,
        actor: ACTOR,
      });

      expect(res.changed).toBe(true);
      expect(lastPlan?.leadUpdate?.newStatus).toBe(LeadStatus.A_RECONTACTER);
      expect(lastPlan?.interactions.map((i) => i.type)).toEqual([
        'appel',
        'changement_statut',
      ]);
    });

    it('a_repondu sans choix : 400, aucune écriture', async () => {
      await expect(
        service.recordCallOutcome({
          leadId: LEAD_ID,
          appel: appelRow(StatutAppel.A_REPONDU),
          outcome: StatutAppel.A_REPONDU,
          actor: ACTOR,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(writer.apply).not.toHaveBeenCalled();
    });

    it('a_repondu + choix intéressé depuis nouveau : update vers intéressé', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.NOUVEAU);

      const res = await service.recordCallOutcome({
        leadId: LEAD_ID,
        appel: appelRow(StatutAppel.A_REPONDU),
        outcome: StatutAppel.A_REPONDU,
        chosenLeadStatus: LeadStatus.INTERESSE,
        actor: ACTOR,
      });

      expect(res.changed).toBe(true);
      expect(lastPlan?.leadUpdate?.newStatus).toBe(LeadStatus.INTERESSE);
      expect(lastPlan?.interactions[1]).toMatchObject({
        type: 'changement_statut',
        contenu: 'nouveau → intéressé',
      });
    });

    it('choix incohérent avec l\'issue : 400', async () => {
      await expect(
        service.recordCallOutcome({
          leadId: LEAD_ID,
          appel: appelRow(StatutAppel.A_REPONDU),
          outcome: StatutAppel.A_REPONDU,
          chosenLeadStatus: LeadStatus.DEVIS_ENVOYE,
          actor: ACTOR,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('cible = statut courant : trace l\'appel mais pas d\'update ni d\'audit', async () => {
      reader.getStatus.mockResolvedValue(LeadStatus.A_RECONTACTER);

      const res = await service.recordCallOutcome({
        leadId: LEAD_ID,
        appel: appelRow(StatutAppel.NRP),
        outcome: StatutAppel.NRP,
        actor: ACTOR,
      });

      expect(res.changed).toBe(false);
      expect(lastPlan?.leadUpdate).toBeUndefined();
      expect(lastPlan?.interactions).toHaveLength(1);
      expect(lastPlan?.interactions[0].type).toBe('appel');
    });
  });
});
