import { Injectable } from '@nestjs/common';
import { KpiRepository, DevisKpiRow } from './kpi.repository';
import { KpiDashboardDto, QuotePerformance } from './dto/kpi-dashboard.dto';
import {
  generateLast12MonthKeys,
  calculateChartAndEvolution,
} from 'src/common/utils/dashboard.helper';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { ProjectsService } from 'src/projects/projects.service';
import { StatutDevis } from 'src/domain';

@Injectable()
export class KpiService {
  constructor(
    private readonly kpiRepository: KpiRepository,
    private readonly projectsService: ProjectsService,
  ) {}

  async getDashboardKpi(
    projectId: string,
    user: AuthenticatedUser,
  ): Promise<KpiDashboardDto> {
    // `projectId` vient de la query : sans ce contrôle, n'importe quel client
    // authentifié lirait les KPI d'un projet qui ne lui appartient pas.
    await this.projectsService.requireAccessibleProject(user.id, projectId);

    // Borne basse des 12 mois glissants (1er jour du mois, il y a 11 mois).
    const dateLimit = new Date();
    dateLimit.setMonth(dateLimit.getMonth() - 11);
    dateLimit.setDate(1);
    dateLimit.setHours(0, 0, 0, 0);

    const [devisRows, leadsRows, commerciauxCount] = await Promise.all([
      this.kpiRepository.getDevisRawForProject(projectId),
      this.kpiRepository.getQualifiedLeadsCreatedAt(
        projectId,
        dateLimit.toISOString(),
      ),
      this.kpiRepository.countActiveCommerciaux(projectId),
    ]);

    const clesMois = generateLast12MonthKeys();

    const stats = this.computeDevisStats(devisRows, clesMois);
    const newLead = this.computeNewLeadStat(leadsRows, clesMois);

    const quotePerformance = this.computeQuotePerformance(devisRows, clesMois);

    return { stats, newLead, commerciauxCount, quotePerformance };
  }

  private computeQuotePerformance(
    devisRows: DevisKpiRow[],
    monthKeys: string[],
  ): QuotePerformance {
    const monthly = monthKeys.map((month) => ({
      month,
      sentCount: 0,
      sentAmount: 0,
      signedCount: 0,
      signedAmount: 0,
    }));
    const byMonth = new Map(monthly.map((item) => [item.month, item]));
    let pendingCount = 0;
    let pendingAmount = 0;
    let oldestSentAt: string | null = null;

    for (const quote of devisRows) {
      const amount = Number(quote.amount_ttc || 0);
      const sentMonth = this.monthKey(quote.sent_at);
      const signedMonth = this.monthKey(quote.signed_at);

      if (sentMonth) {
        const bucket = byMonth.get(sentMonth);
        if (bucket) {
          bucket.sentCount += 1;
          bucket.sentAmount += amount;
        }
      }

      if (
        signedMonth &&
        (quote.devis_status === StatutDevis.SIGNE ||
          quote.devis_status === StatutDevis.PAYE)
      ) {
        const bucket = byMonth.get(signedMonth);
        if (bucket) {
          bucket.signedCount += 1;
          bucket.signedAmount += amount;
        }
      }

      if (quote.devis_status === StatutDevis.ENVOYE) {
        pendingCount += 1;
        pendingAmount += amount;
        if (quote.sent_at && (!oldestSentAt || quote.sent_at < oldestSentAt)) {
          oldestSentAt = quote.sent_at;
        }
      }
    }

    const current = monthly.at(-1);
    const previous = monthly.at(-2);
    const rate = (sent: number, signed: number) =>
      sent > 0 ? Number(((signed / sent) * 100).toFixed(1)) : null;
    const currentRate = rate(
      current?.sentCount ?? 0,
      current?.signedCount ?? 0,
    );
    const previousRate = rate(
      previous?.sentCount ?? 0,
      previous?.signedCount ?? 0,
    );
    const evolutionPercentage =
      currentRate === null || previousRate === null
        ? null
        : Number((currentRate - previousRate).toFixed(1));

    return {
      monthly,
      conversion: {
        currentRate,
        previousRate,
        evolutionPercentage,
        signedCount: current?.signedCount ?? 0,
        sentCount: current?.sentCount ?? 0,
      },
      pending: { count: pendingCount, amount: pendingAmount, oldestSentAt },
    };
  }

  private computeDevisStats(
    devisRows: DevisKpiRow[],
    clesMois: string[],
  ): KpiDashboardDto['stats'] {
    // Valeurs courantes (tout l'historique).
    let caPotentielTotal = 0;
    let devisTotalCount = 0;
    let devisEnvoyesCount = 0;
    let devisAcceptesCount = 0;
    let devisRefusesCount = 0;

    // Buckets mensuels (sparkline + evolution).
    const structureCa = this.initBuckets(clesMois);
    const structureTotal = this.initBuckets(clesMois);
    const structureEnvoyes = this.initBuckets(clesMois);
    const structureAcceptes = this.initBuckets(clesMois);
    const structureRefuses = this.initBuckets(clesMois);

    for (const devis of devisRows) {
      const montant = Number(devis.amount_ttc || 0);
      const estRefuse = devis.devis_status === StatutDevis.REFUSE;
      const estEnvoye = devis.devis_status === StatutDevis.ENVOYE;
      const estSigne =
        devis.devis_status === StatutDevis.SIGNE ||
        devis.devis_status === StatutDevis.PAYE;

      // Le total et le CA excluent les devis refusés.
      if (!estRefuse) {
        caPotentielTotal += montant;
        devisTotalCount += 1;
      }
      if (estEnvoye) devisEnvoyesCount += 1;
      if (estSigne) devisAcceptesCount += 1;
      if (estRefuse) devisRefusesCount += 1;

      const cleMois = this.monthKey(devis.created_at);
      if (cleMois && structureTotal[cleMois] !== undefined) {
        if (!estRefuse) {
          structureCa[cleMois] += montant;
          structureTotal[cleMois] += 1;
        }
        if (estEnvoye) structureEnvoyes[cleMois] += 1;
        if (estSigne) structureAcceptes[cleMois] += 1;
        if (estRefuse) structureRefuses[cleMois] += 1;
      }
    }

    const caCalc = calculateChartAndEvolution(structureCa, clesMois);
    const totalCalc = calculateChartAndEvolution(structureTotal, clesMois);
    const envoyesCalc = calculateChartAndEvolution(structureEnvoyes, clesMois);
    const acceptesCalc = calculateChartAndEvolution(
      structureAcceptes,
      clesMois,
    );
    const refusesCalc = calculateChartAndEvolution(structureRefuses, clesMois);

    return {
      chiffreAffaires: {
        currentValue: caPotentielTotal,
        evolutionPercentage: caCalc.evolutionPercentage,
        chartPoints: caCalc.chartPoints,
      },
      totalDevis: {
        currentValue: devisTotalCount,
        evolutionPercentage: totalCalc.evolutionPercentage,
        chartPoints: totalCalc.chartPoints,
      },
      devisEnvoyes: {
        currentValue: devisEnvoyesCount,
        evolutionPercentage: envoyesCalc.evolutionPercentage,
        chartPoints: envoyesCalc.chartPoints,
      },
      devisAcceptes: {
        currentValue: devisAcceptesCount,
        evolutionPercentage: acceptesCalc.evolutionPercentage,
        chartPoints: acceptesCalc.chartPoints,
      },
      // Hors périmètre pour le moment (taux d'engagement ignoré).
      tauxEngagement: {
        currentValue: 0,
        evolutionPercentage: 0,
        chartPoints: [],
      },
      devisRefuses: {
        currentValue: devisRefusesCount,
        evolutionPercentage: refusesCalc.evolutionPercentage,
        chartPoints: refusesCalc.chartPoints,
      },
    };
  }

  private computeNewLeadStat(
    leadsRows: { created_at: string | null }[],
    clesMois: string[],
  ): KpiDashboardDto['newLead'] {
    const structureLeads = this.initBuckets(clesMois);

    for (const lead of leadsRows) {
      const cleMois = this.monthKey(lead.created_at);
      if (cleMois && structureLeads[cleMois] !== undefined) {
        structureLeads[cleMois] += 1;
      }
    }

    const leadsCalc = calculateChartAndEvolution(structureLeads, clesMois);
    // "Nouveaux leads du mois actuel" = dernier bucket des 12 mois glissants.
    const total = leadsCalc.chartPoints[leadsCalc.chartPoints.length - 1] ?? 0;

    return {
      total,
      evolutionPercentage: leadsCalc.evolutionPercentage,
      chartPoints: leadsCalc.chartPoints,
    };
  }

  private initBuckets(clesMois: string[]): { [key: string]: number } {
    const buckets: { [key: string]: number } = {};
    for (const cle of clesMois) buckets[cle] = 0;
    return buckets;
  }

  private monthKey(dateIso: string | null): string | null {
    if (!dateIso) return null;
    const date = new Date(dateIso);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }
}
