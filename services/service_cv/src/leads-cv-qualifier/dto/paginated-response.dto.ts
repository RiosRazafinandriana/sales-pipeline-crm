import { LeadCvQualifierDto } from './lead-cv-qualifier.dto';

export class PaginatedResponseDto {
  data: LeadCvQualifierDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;

  constructor(
    data: LeadCvQualifierDto[],
    total: number,
    page: number,
    limit: number,
  ) {
    this.data = data;
    this.total = total;
    this.page = page;
    this.limit = limit;
    this.totalPages = Math.ceil(total / limit);
  }
}
