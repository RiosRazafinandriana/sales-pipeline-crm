import {
  Column,
  InteractionActorType,
  InteractionsType,
  StatutDevis,
  Transition,
} from 'src/domain';
import { KanbanRepository } from 'src/kanban/kanban.repository';
import { AReponduColumnService } from './a-repondu.service';

describe('AReponduColumnService', () => {
  const idLead = '4dc6ec5e-f20a-49ad-bfe6-f9dc9a43f922';
  const idCommercial = '267a24ca-3d93-46a7-a20f-2f67ef304d65';
  const idQuote = '0248740a-08da-49e7-9124-09db35c98e6e';

  let applyTransition: jest.Mock;
  let service: AReponduColumnService;

  beforeEach(() => {
    applyTransition = jest.fn().mockResolvedValue(undefined);
    service = new AReponduColumnService({
      applyTransition,
    } as unknown as KanbanRepository);
  });

  it('passe le lead à acquis sans inventer un paiement', async () => {
    await service.process(Transition.A_REPONDU_VERS_ACQUIS, {
      idLead,
      idCommercial,
      idQuote,
    });

    expect(applyTransition).toHaveBeenCalledWith({
      idLead,
      leadStatus: Column.ACQUIS,
      interactions: [
        {
          idCommercial,
          type: InteractionsType.CHANGEMENT_STATUT,
          auteur: InteractionActorType.COMMERCIAL,
          contenu: Transition.A_REPONDU_VERS_ACQUIS,
        },
      ],
      quote: { idQuote },
    });
  });

  it('refuse le devis et passe le lead à perdu', async () => {
    await service.process(Transition.A_REPONDU_VERS_PERDU, {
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
          contenu: Transition.A_REPONDU_VERS_PERDU,
        },
      ],
      quote: {
        idQuote,
        quoteStatus: StatutDevis.REFUSE,
      },
    });
  });

  it('refuse le devis et replace le lead dans devis à envoyer', async () => {
    await service.process(Transition.A_REPONDU_VERS_DEVIS_A_ENVOYER, {
      idLead,
      idCommercial,
      idQuote,
    });

    expect(applyTransition).toHaveBeenCalledWith({
      idLead,
      leadStatus: Column.DEVIS_A_ENVOYER,
      interactions: [
        {
          idCommercial,
          type: InteractionsType.CHANGEMENT_STATUT,
          auteur: InteractionActorType.COMMERCIAL,
          contenu: Transition.A_REPONDU_VERS_DEVIS_A_ENVOYER,
        },
      ],
      quote: {
        idQuote,
        quoteStatus: StatutDevis.REFUSE,
      },
    });
  });
});
