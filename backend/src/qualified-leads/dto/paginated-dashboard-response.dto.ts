import { QualifiedLeadDashboardDto } from './qualified-lead-dashboard.dto';

export class PaginatedDashboardResponseDto {
  data: QualifiedLeadDashboardDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;

  constructor(
    data: QualifiedLeadDashboardDto[],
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
