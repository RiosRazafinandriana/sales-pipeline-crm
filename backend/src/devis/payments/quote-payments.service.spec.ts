import { ConflictException } from '@nestjs/common';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import {
  QuotePaymentMethod,
  QuotePaymentStatus,
  StatutDevis,
} from 'src/domain';
import type { ProjectsService } from 'src/projects/projects.service';
import type { QuotePaymentsRepository } from './quote-payments.repository';
import { QuotePaymentsService } from './quote-payments.service';

describe('QuotePaymentsService', () => {
  const user = {
    id: '267a24ca-3d93-46a7-a20f-2f67ef304d65',
  } as AuthenticatedUser;
  const quoteId = '0248740a-08da-49e7-9124-09db35c98e6e';
  const context = {
    id: quoteId,
    amount_ttc: 2400,
    paid_amount: 0,
    payment_status: QuotePaymentStatus.UNPAID,
    devis_status: StatutDevis.SIGNE,
    devise: 'EUR',
    qualified_leads: {
      id: '4dc6ec5e-f20a-49ad-bfe6-f9dc9a43f922',
      project_id: 'd55942e2-7122-4232-9317-830fffc53b9d',
    },
  };

  const repository = {
    findContext: jest.fn(),
    record: jest.fn(),
    list: jest.fn(),
  };
  const projects = { requireAccessibleProject: jest.fn() };
  const service = new QuotePaymentsService(
    repository as unknown as QuotePaymentsRepository,
    projects as unknown as ProjectsService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    repository.findContext.mockResolvedValue(context);
    repository.record.mockResolvedValue({});
    repository.list.mockResolvedValue([]);
    projects.requireAccessibleProject.mockResolvedValue(undefined);
  });

  it('enregistre un règlement reçu sans créer de lien de paiement', async () => {
    await service.record(
      quoteId,
      {
        amount: 600,
        paidAt: '2026-08-13T09:00:00.000Z',
        method: QuotePaymentMethod.BANK_TRANSFER,
        reference: 'VIR-42',
        requestId: '1b16f493-01c8-4498-bc34-d1ef4542f119',
      },
      user,
    );

    expect(repository.record).toHaveBeenCalledWith(
      expect.objectContaining({
        quoteId,
        amount: 600,
        method: QuotePaymentMethod.BANK_TRANSFER,
        reference: 'VIR-42',
      }),
    );
  });

  it('refuse un paiement sur un devis non signé', async () => {
    repository.findContext.mockResolvedValue({
      ...context,
      devis_status: StatutDevis.ENVOYE,
    });

    await expect(
      service.record(
        quoteId,
        {
          amount: 100,
          paidAt: '2026-08-13T09:00:00.000Z',
          method: QuotePaymentMethod.CASH,
          requestId: '1b16f493-01c8-4498-bc34-d1ef4542f119',
        },
        user,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
