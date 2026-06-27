import { Injectable } from '@nestjs/common';
import { LeadsCvQualifierRepository } from './leads-cv-qualifier.repository';
import { LeadCvQualifierDto } from './dto/lead-cv-qualifier.dto';
import { PaginatedResponseDto } from './dto/paginated-response.dto';
import { generateLast12MonthKeys, calculateChartAndEvolution } from 'src/common/utils/dashboard.helper';

@Injectable()
export class LeadsCvQualifierService {
  constructor(
    private readonly leadsCvQualifierRepository: LeadsCvQualifierRepository,
  ) {}

  async getAllLeadsCvQualifier(
    page: number = 1,
    limit: number = 10,
  ): Promise<PaginatedResponseDto> {
    const offset = (page - 1) * limit;
    const { data, total } =
      await this.leadsCvQualifierRepository.findLeadsCvQualifier(
        offset,
        limit,
      );

    const mappedData = data
    .filter(lead => {
      const devis = lead.devis_envoyer_cv?.[0];
      return !devis || devis.devis_status !== 'KO';
    })
  .map((lead) => new LeadCvQualifierDto(lead));

    return new PaginatedResponseDto(mappedData, total, page, limit);
  }

  async getNewLeadsCount() {
    const isoDate = new Date(
      Date.now() - 3 * 24 * 60 * 60 * 1000,
    ).toISOString();

    const [count, historiqueLeadsRaw] = await Promise.all([
      this.leadsCvQualifierRepository.findNewLeadsCvQualifier(isoDate),
      this.leadsCvQualifierRepository.getNewLeadsHistoryLast12Months(),
    ]);

    const clesMois = generateLast12MonthKeys();
    const structureNouveauxLeads: { [key: string]: number } = {};

    clesMois.forEach((cle) => {
      structureNouveauxLeads[cle] = 0;
    });

    historiqueLeadsRaw.forEach((lead) => {
      if (!lead.created_time) return;

      const date = new Date(lead.created_time);
      const cleMois = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

      if (structureNouveauxLeads[cleMois] !== undefined) {
        structureNouveauxLeads[cleMois] += 1;
      }
    });

    const { chartPoints, evolutionPercentage } = calculateChartAndEvolution(
      structureNouveauxLeads,
      clesMois,
    );

    return {
      total: count,
      currentValue: count,
      evolutionPercentage,
      chartPoints,
    };
  }
}
