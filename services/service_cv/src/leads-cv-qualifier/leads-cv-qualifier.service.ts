import { Injectable } from '@nestjs/common';
import { LeadsCvQualifierRepository } from './leads-cv-qualifier.repository';
import { LeadCvQualifierDto } from './dto/lead-cv-qualifier.dto';
import { PaginatedResponseDto } from './dto/paginated-response.dto';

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

    const mappedData = data.map((lead) => new LeadCvQualifierDto(lead));

    return new PaginatedResponseDto(mappedData, total, page, limit);
  }

  async getNewLeadsCount() {
    const isoDate = new Date(
      Date.now() - 3 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const count =
      await this.leadsCvQualifierRepository.findNewLeadsCvQualifier(isoDate);
    return { total: count };
  }
}
