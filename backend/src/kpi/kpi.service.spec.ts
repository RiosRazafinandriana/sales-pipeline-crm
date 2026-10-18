import { KpiService } from './kpi.service';
import { StatutDevis } from 'src/domain';
import type { KpiRepository } from './kpi.repository';
import type { ProjectsService } from 'src/projects/projects.service';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';

function dateInMonth(offset: number, day = 10): string {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() + offset);
  date.setDate(day);
  date.setHours(12, 0, 0, 0);
  return date.toISOString();
}

describe('KpiService quote performance', () => {
  it('agrège les envois, signatures et devis en attente sur leurs dates métier', async () => {
    const repository = {
      getDevisRawForProject: jest.fn().mockResolvedValue([
        {
          amount_ttc: 1200,
          devis_status: StatutDevis.SIGNE,
          created_at: dateInMonth(-1),
          sent_at: dateInMonth(-1),
          signed_at: dateInMonth(0),
        },
        {
          amount_ttc: 800,
          devis_status: StatutDevis.PAYE,
          created_at: dateInMonth(0),
          sent_at: dateInMonth(0),
          signed_at: dateInMonth(0),
        },
        {
          amount_ttc: 500,
          devis_status: StatutDevis.ENVOYE,
          created_at: dateInMonth(0),
          sent_at: dateInMonth(0, 5),
          signed_at: null,
        },
      ]),
      getQualifiedLeadsCreatedAt: jest.fn().mockResolvedValue([]),
      countActiveCommerciaux: jest.fn().mockResolvedValue(0),
    };
    const projects = { requireAccessibleProject: jest.fn() };
    const service = new KpiService(
      repository as unknown as KpiRepository,
      projects as unknown as ProjectsService,
    );

    const result = await service.getDashboardKpi('project-id', {
      id: 'user-id',
    } as AuthenticatedUser);
    const current = result.quotePerformance.monthly.at(-1);
    const previous = result.quotePerformance.monthly.at(-2);

    expect(previous).toMatchObject({ sentCount: 1, sentAmount: 1200 });
    expect(current).toMatchObject({
      sentCount: 2,
      sentAmount: 1300,
      signedCount: 2,
      signedAmount: 2000,
    });
    expect(result.quotePerformance.conversion.currentRate).toBe(100);
    expect(result.quotePerformance.pending).toEqual({
      count: 1,
      amount: 500,
      oldestSentAt: dateInMonth(0, 5),
    });
  });

  it('renvoie un taux indisponible quand aucun devis n’a été envoyé', async () => {
    const repository = {
      getDevisRawForProject: jest.fn().mockResolvedValue([]),
      getQualifiedLeadsCreatedAt: jest.fn().mockResolvedValue([]),
      countActiveCommerciaux: jest.fn().mockResolvedValue(0),
    };
    const service = new KpiService(
      repository as unknown as KpiRepository,
      { requireAccessibleProject: jest.fn() } as unknown as ProjectsService,
    );

    const result = await service.getDashboardKpi('project-id', {
      id: 'user-id',
    } as AuthenticatedUser);

    expect(result.quotePerformance.conversion.currentRate).toBeNull();
    expect(result.quotePerformance.monthly).toHaveLength(12);
  });
});
