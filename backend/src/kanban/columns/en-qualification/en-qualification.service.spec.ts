import { BadRequestException } from '@nestjs/common';
import {
  appelState,
  Column,
  InteractionActorType,
  InteractionsType,
  Transition,
} from 'src/domain';
import { KanbanRepository } from 'src/kanban/kanban.repository';
import { EnQualificationColumnService } from './en-qualification.service';

describe('EnQualificationColumnService', () => {
  const idLead = '4dc6ec5e-f20a-49ad-bfe6-f9dc9a43f922';
  const idCommercial = '267a24ca-3d93-46a7-a20f-2f67ef304d65';
  const recontactDate = '2026-11-29T09:00:00.000Z';

  let applyTransition: jest.Mock;
  let service: EnQualificationColumnService;

  beforeEach(() => {
    applyTransition = jest.fn().mockResolvedValue(undefined);
    service = new EnQualificationColumnService({
      applyTransition,
    } as unknown as KanbanRepository);
  });

  it('crée atomiquement l’appel, le rappel daté et le changement de statut', async () => {
    await service.process(
      Transition.EN_QUALIFICATION_VERS_A_RECONTACTER,
      {
        idLead,
        idCommercial,
        noteAppel: 'Prospect indisponible.',
        noteRappel: 'Rappeler après son déplacement.',
        duree_appel: 42,
        recontactDate,
        statut_communication: appelState.NRP,
      },
      { expectedVersion: 3 },
    );

    expect(applyTransition).toHaveBeenCalledWith({
      idLead,
      leadStatus: Column.A_RECONTACTER,
      interactions: [
        {
          idCommercial,
          type: InteractionsType.APPEL,
          auteur: InteractionActorType.COMMERCIAL,
          contenu: 'Prospect indisponible.',
          duree_appel: 42,
          statut_communication: appelState.NRP,
        },
        {
          idCommercial,
          type: InteractionsType.RAPPEL,
          auteur: InteractionActorType.COMMERCIAL,
          contenu: 'Rappeler après son déplacement.',
          date_planifiee: recontactDate,
        },
        {
          idCommercial,
          type: InteractionsType.CHANGEMENT_STATUT,
          auteur: InteractionActorType.COMMERCIAL,
          contenu: Transition.EN_QUALIFICATION_VERS_A_RECONTACTER,
        },
      ],
      expectedVersion: 3,
    });
  });

  it.each([undefined, 'date-invalide'])(
    'refuse une date de rappel absente ou invalide : %s',
    async (invalidDate) => {
      await expect(
        service.process(Transition.EN_QUALIFICATION_VERS_A_RECONTACTER, {
          idLead,
          idCommercial,
          recontactDate: invalidDate,
          statut_communication: appelState.MESSAGERIE,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(applyTransition).not.toHaveBeenCalled();
    },
  );

  it('refuse un résultat d’appel incompatible avec un rappel', async () => {
    await expect(
      service.process(Transition.EN_QUALIFICATION_VERS_A_RECONTACTER, {
        idLead,
        idCommercial,
        recontactDate,
        statut_communication: appelState.NON_ATTRIBUE,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(applyTransition).not.toHaveBeenCalled();
  });
});
