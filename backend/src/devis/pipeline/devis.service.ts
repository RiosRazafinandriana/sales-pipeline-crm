import { Injectable } from '@nestjs/common';
import { DevisRepository } from './devis.repository';
import { DevisDto } from './dto/devis.dto';
import {
  generateLast12MonthKeys,
  calculateChartAndEvolution,
} from 'src/common/utils/dashboard.helper';

@Injectable()
export class DevisService {
  constructor(private readonly devisRepository: DevisRepository) {}

  async getStatsParStatus() {
    return await this.devisRepository.getStatsParStatus();
  }

  // Pipeline des devis (donut "par statut") : total des devis non refusés du
  // projet + répartition par qualification du lead (chaud / tiede / froid),
  // plus le segment "à relancer".
  // Les segments sont exclusifs : un devis au statut `a_relancer` est compté
  // dans `aRelancer` et n'est pas re-compté dans sa qualification.
  async getPipeline(projectId: string) {
    const rows =
      await this.devisRepository.getPipelineRawForProject(projectId);

    const parQualification = { chaud: 0, tiede: 0, froid: 0, aRelancer: 0 };

    for (const row of rows) {
      if (row.devis_status === 'a_relancer') {
        parQualification.aRelancer += 1;
        continue;
      }

      const qualification = row.qualification_lead;
      if (qualification && qualification in parQualification) {
        parQualification[qualification as keyof typeof parQualification] += 1;
      }
    }

    return { total: rows.length, parQualification };
  }
  async getDevisDashboard() {
    const [listeDevis, donneesStats, totalCaPotentiel, historiqueCaRaw] =
      await Promise.all([
        this.devisRepository.findAllDevis(),
        this.devisRepository.getDevisStatsRaw(),
        this.devisRepository.getCaPotentielTotal(),
        this.devisRepository.getCaHistoryLast12Months(),
      ]);

    let devisTotalCount = donneesStats.length;
    let devisEnvoyesCount = 0;
    let devisAcceptesCount = 0;

    donneesStats.forEach((devis) => {
      if (devis.devis_status === 'en attente de reponse') {
        devisEnvoyesCount += 1;
      } else if (
        devis.devis_status === 'gagne' ||
        devis.devis_status === 'valide'
      ) {
        devisAcceptesCount += 1;
      }
    });

    const tauxEngagementActuel =
      devisTotalCount > 0
        ? Number(((devisAcceptesCount / devisTotalCount) * 100).toFixed(1))
        : 0;

    const clesMois = generateLast12MonthKeys();

    const structureCa: { [key: string]: number } = {};
    const structureTotalDevis: { [key: string]: number } = {};
    const structureDevisEnvoyes: { [key: string]: number } = {};
    const structureDevisAcceptes: { [key: string]: number } = {};
    const structureTauxEngagement: { [key: string]: number } = {};

    clesMois.forEach((cle) => {
      structureCa[cle] = 0;
      structureTotalDevis[cle] = 0;
      structureDevisEnvoyes[cle] = 0;
      structureDevisAcceptes[cle] = 0;
      structureTauxEngagement[cle] = 0;
    });

    historiqueCaRaw.forEach((devis) => {
      if (!devis.created_at) return;
      const date = new Date(devis.created_at);
      const cleMois = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

      if (structureCa[cleMois] !== undefined) {
        if (devis.devis_status !== 'KO') {
          structureCa[cleMois] += Number(devis.montant_devis_ttc || 0);
        }

        structureTotalDevis[cleMois] += 1;

        if (devis.devis_status === 'en attente de reponse') {
          structureDevisEnvoyes[cleMois] += 1;
        } else if (
          devis.devis_status === 'gagne' ||
          devis.devis_status === 'valide'
        ) {
          structureDevisAcceptes[cleMois] += 1;
        }
      }
    });

    clesMois.forEach((cle) => {
      const totalDuMois = structureTotalDevis[cle];
      const acceptesDuMois = structureDevisAcceptes[cle];
      structureTauxEngagement[cle] =
        totalDuMois > 0
          ? Number(((acceptesDuMois / totalDuMois) * 100).toFixed(1))
          : 0;
    });

    const caCalculated = calculateChartAndEvolution(structureCa, clesMois);
    const totalDevisCalculated = calculateChartAndEvolution(
      structureTotalDevis,
      clesMois,
    );
    const devisEnvoyesCalculated = calculateChartAndEvolution(
      structureDevisEnvoyes,
      clesMois,
    );
    const devisAcceptesCalculated = calculateChartAndEvolution(
      structureDevisAcceptes,
      clesMois,
    );
    const tauxEngagementCalculated = calculateChartAndEvolution(
      structureTauxEngagement,
      clesMois,
    );

    const stats = {
      chiffreAffaires: {
        currentValue: totalCaPotentiel,
        evolutionPercentage: caCalculated.evolutionPercentage,
        chartPoints: caCalculated.chartPoints,
      },
      totalDevis: {
        currentValue: devisTotalCount,
        evolutionPercentage: totalDevisCalculated.evolutionPercentage,
        chartPoints: totalDevisCalculated.chartPoints,
      },
      devisEnvoyes: {
        currentValue: devisEnvoyesCount,
        evolutionPercentage: devisEnvoyesCalculated.evolutionPercentage,
        chartPoints: devisEnvoyesCalculated.chartPoints,
      },
      devisAcceptes: {
        currentValue: devisAcceptesCount,
        evolutionPercentage: devisAcceptesCalculated.evolutionPercentage,
        chartPoints: devisAcceptesCalculated.chartPoints,
      },
      tauxEngagement: {
        currentValue: tauxEngagementActuel,
        evolutionPercentage: tauxEngagementCalculated.evolutionPercentage,
        chartPoints: tauxEngagementCalculated.chartPoints,
      },
    };

    const devisNettoyes = listeDevis.map((devis) => new DevisDto(devis));

    return { stats, devis: devisNettoyes };
  }
}
