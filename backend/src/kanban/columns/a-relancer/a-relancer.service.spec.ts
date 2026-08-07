import {
  Column,
  InteractionActorType,
  InteractionsType,
  StatutDevis,
  Transition,
} from 'src/domain';
import { KanbanRepository } from 'src/kanban/kanban.repository';
import { ARelancerColumnService } from './a-relancer.service';

describe('ARelancerColumnService', () => {
  const idLead = '4dc6ec5e-f20a-49ad-bfe6-f9dc9a43f922';
  const idCommercial = '267a24ca-3d93-46a7-a20f-2f67ef304d65';
  const idQuote = '0248740a-08da-49e7-9124-09db35c98e6e';

  let applyTransition: jest.Mock;
  let service: ARelancerColumnService;

  beforeEach(() => {
    applyTransition = jest.fn().mockResolvedValue(undefined);
    service = new ARelancerColumnService({
      applyTransition,
    } as unknown as KanbanRepository);
  });

  it('passe le lead à répondu lorsqu’une réponse arrive pendant la relance', async () => {
    await service.process(Transition.A_RELANCER_VERS_A_REPONDU, {
      idLead,
      idQuote,
      contenu: 'Le client a répondu au devis.',
    });

    expect(applyTransition).toHaveBeenCalledWith({
      idLead,
      leadStatus: Column.A_REPONDU,
      interactions: [
        {
          idCommercial: undefined,
          idQuote,
          type: InteractionsType.REPONSE_DEVIS,
          auteur: InteractionActorType.SYSTEME,
          contenu: 'Le client a répondu au devis.',
        },
        {
          idCommercial: undefined,
          type: InteractionsType.CHANGEMENT_STATUT,
          auteur: InteractionActorType.SYSTEME,
          contenu: Transition.A_RELANCER_VERS_A_REPONDU,
        },
      ],
    });
  });

  it('passe le lead à perdu et refuse le devis', async () => {
    await service.process(Transition.A_RELANCER_VERS_PERDU, {
      idLead,
      idCommercial,
      idQuote,
    });

    expect(applyTransition).toHaveBeenCalledWith({
      idLead,
      leadStatus: Column.PERDU,
      interactions: [
        {
          idCommercial,
          type: InteractionsType.CHANGEMENT_STATUT,
          auteur: InteractionActorType.COMMERCIAL,
          contenu: Transition.A_RELANCER_VERS_PERDU,
        },
      ],
      quote: {
        idQuote,
        quoteStatus: StatutDevis.REFUSE,
      },
    });
  });
});
