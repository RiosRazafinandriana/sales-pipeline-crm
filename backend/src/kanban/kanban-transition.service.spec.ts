import { ConflictException } from '@nestjs/common';
import { Column, Transition } from 'src/domain';
import { ColumnResolver } from './columns/column.resolver';
import { KanbanRepository } from './kanban.repository';
import { KanbanTransitionService } from './kanban-transition.service';
import { InteractionsService } from 'src/interactions/interactions.service';

describe('KanbanTransitionService', () => {
  const process = jest.fn().mockResolvedValue({ success: true });
  const resolver = {
    getService: jest.fn().mockReturnValue({ process }),
  };
  const repository = {
    getLeadTreatmentSnapshot: jest.fn(),
    quoteBelongsToLead: jest.fn().mockResolvedValue(true),
  };
  const interactionsService = {
    recordSystemQuoteResponse: jest.fn().mockResolvedValue(undefined),
  };
  const service = new KanbanTransitionService(
    resolver as unknown as ColumnResolver,
    repository as unknown as KanbanRepository,
    interactionsService as unknown as InteractionsService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    repository.getLeadTreatmentSnapshot.mockResolvedValue({
      lead_status: Column.DEVIS_ENVOYE,
      version: 8,
    });
    repository.quoteBelongsToLead.mockResolvedValue(true);
    interactionsService.recordSystemQuoteResponse.mockResolvedValue(undefined);
  });

  it('résout la colonne et transmet la version au service métier', async () => {
    const payload = { idLead: 'lead-1', idQuote: 'quote-1' };

    await expect(
      service.execute(
        Column.DEVIS_ENVOYE,
        Transition.DEVIS_ENVOYE_VERS_A_RELANCER,
        payload,
      ),
    ).resolves.toEqual({ success: true });

    expect(resolver.getService).toHaveBeenCalledWith(Column.DEVIS_ENVOYE);
    expect(process).toHaveBeenCalledWith(
      Transition.DEVIS_ENVOYE_VERS_A_RELANCER,
      payload,
      { expectedVersion: 8 },
    );
  });

  it('refuse une transition depuis une colonne devenue obsolète', async () => {
    repository.getLeadTreatmentSnapshot.mockResolvedValue({
      lead_status: Column.A_RELANCER,
      version: 9,
    });

    await expect(
      service.execute(
        Column.DEVIS_ENVOYE,
        Transition.DEVIS_ENVOYE_VERS_A_RELANCER,
        { idLead: 'lead-1', idQuote: 'quote-1' },
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(process).not.toHaveBeenCalled();
  });

  it.each([
    [Column.DEVIS_ENVOYE, Transition.DEVIS_ENVOYE_VERS_A_REPONDU],
    [Column.A_RELANCER, Transition.A_RELANCER_VERS_A_REPONDU],
  ])(
    'enregistre une réponse depuis %s avec la transition adaptée',
    async (source, transition) => {
      repository.getLeadTreatmentSnapshot.mockResolvedValue({
        lead_status: source,
        version: 12,
      });
      const payload = {
        idLead: 'lead-1',
        idQuote: 'quote-1',
        contenu: 'Réponse client détectée par e-mail.',
      };

      await expect(service.recordQuoteResponse(payload)).resolves.toEqual({
        success: true,
        alreadyProcessed: false,
      });
      expect(repository.quoteBelongsToLead).toHaveBeenCalledWith(
        'quote-1',
        'lead-1',
      );
      expect(resolver.getService).toHaveBeenCalledWith(source);
      expect(process).toHaveBeenCalledWith(transition, payload, {
        expectedVersion: 12,
      });
    },
  );

  it('accepte sans doublon une réponse déjà traitée', async () => {
    repository.getLeadTreatmentSnapshot.mockResolvedValue({
      lead_status: Column.A_REPONDU,
      version: 13,
    });

    await expect(
      service.recordQuoteResponse({
        idLead: 'lead-1',
        idQuote: 'quote-1',
        contenu: 'Réponse déjà reçue.',
      }),
    ).resolves.toEqual({ success: true, alreadyProcessed: true });
    expect(process).not.toHaveBeenCalled();
  });

  it("conserve l'acceptation même si une autre réponse avait déjà été traitée", async () => {
    repository.getLeadTreatmentSnapshot.mockResolvedValue({
      lead_status: Column.A_REPONDU,
      version: 14,
    });
    const payload = {
      idLead: 'lead-1',
      idQuote: 'quote-1',
      contenu: 'Le client a accepté le devis DEV-2026-TEST.',
    };

    await expect(service.recordAcceptedQuoteResponse(payload)).resolves.toEqual(
      {
        success: true,
        alreadyProcessed: true,
      },
    );
    expect(interactionsService.recordSystemQuoteResponse).toHaveBeenCalledWith(
      payload.idLead,
      payload.idQuote,
      payload.contenu,
    );
  });
});
