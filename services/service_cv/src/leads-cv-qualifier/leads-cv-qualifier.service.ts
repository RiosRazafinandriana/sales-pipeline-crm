import { Injectable } from '@nestjs/common';
import { LeadsCvQualifierRepository } from './leads-cv-qualifier.repository';
import { LeadCvQualifierDto } from './dto/lead-cv-qualifier.dto';

@Injectable()
export class LeadsCvQualifierService {
  constructor(
    private readonly leadsCvQualifierRepository: LeadsCvQualifierRepository,
  ) {}

  async getAllLeadsCvQualifier() {
    const leads = await this.leadsCvQualifierRepository.findLeadsCvQualifier();
    return leads.map((lead) => new LeadCvQualifierDto(lead));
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
