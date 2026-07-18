import { Injectable } from '@nestjs/common';
import { KpiRepository, DevisKpiRow } from './kpi.repository';
import { KpiDashboardDto } from './dto/kpi-dashboard.dto';
import {
  generateLast12MonthKeys,
  calculateChartAndEvolution,
} from 'src/common/utils/dashboard.helper';

// Statut de devis exclu du CA potentiel.
const REFUSED_STATUS = 'refuse';
// Un lead est "nouveau" s'il a été créé il y a moins de 72h.
const NEW_LEAD_WINDOW_MS = 72 * 60 * 60 * 1000;

@Injectable()
export class KpiService {
  constructor(private readonly kpiRepository: KpiRepository) {}

  async getDashboardKpi(projectId: string): Promise<KpiDashboardDto> {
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

    return { stats, newLead, commerciauxCount };
  }

  private computeDevisStats(
    devisRows: DevisKpiRow[],
    clesMois: string[],
  ): KpiDashboardDto['stats'] {
    // Valeurs courantes (tout l'historique).
    let caPotentielTotal = 0;
    let devisEnvoyesCount = 0;
    let devisAcceptesCount = 0;
    const devisTotalCount = devisRows.length;

    // Buckets mensuels (sparkline + evolution).
    const structureCa = this.initBuckets(clesMois);
    const structureTotal = this.initBuckets(clesMois);
    const structureEnvoyes = this.initBuckets(clesMois);
    const structureAcceptes = this.initBuckets(clesMois);

    for (const devis of devisRows) {
      const montant = Number(devis.amount_ttc || 0);
      const estRefuse = devis.devis_status === REFUSED_STATUS;
      const estEnvoye = devis.sent_at != null;
      const estSigne = devis.signed_at != null;

      if (!estRefuse) caPotentielTotal += montant;
      if (estEnvoye) devisEnvoyesCount += 1;
      if (estSigne) devisAcceptesCount += 1;

      const cleMois = this.monthKey(devis.created_at);
      if (cleMois && structureTotal[cleMois] !== undefined) {
        if (!estRefuse) structureCa[cleMois] += montant;
        structureTotal[cleMois] += 1;
        if (estEnvoye) structureEnvoyes[cleMois] += 1;
        if (estSigne) structureAcceptes[cleMois] += 1;
      }
    }

    const caCalc = calculateChartAndEvolution(structureCa, clesMois);
    const totalCalc = calculateChartAndEvolution(structureTotal, clesMois);
    const envoyesCalc = calculateChartAndEvolution(structureEnvoyes, clesMois);
    const acceptesCalc = calculateChartAndEvolution(structureAcceptes, clesMois);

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
    };
  }

  private computeNewLeadStat(
    leadsRows: { created_at: string | null }[],
    clesMois: string[],
  ): KpiDashboardDto['newLead'] {
    const seuilNouveau = Date.now() - NEW_LEAD_WINDOW_MS;
    let total = 0;

    const structureLeads = this.initBuckets(clesMois);

    for (const lead of leadsRows) {
      if (!lead.created_at) continue;
      const createdAt = new Date(lead.created_at);

      if (createdAt.getTime() >= seuilNouveau) total += 1;

      const cleMois = this.monthKey(lead.created_at);
      if (cleMois && structureLeads[cleMois] !== undefined) {
        structureLeads[cleMois] += 1;
      }
    }

    const leadsCalc = calculateChartAndEvolution(structureLeads, clesMois);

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
