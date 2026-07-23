import { Injectable } from "@nestjs/common";
import { QualifiedLeadsRepository } from "./qualified-leads.repository";
import { PaginatedDashboardResponseDto } from "./dto/paginated-dashboard-response.dto";
import { QualifiedLeadDashboardDto } from "./dto/qualified-lead-dashboard.dto";

@Injectable()
export class CommercialQualifiedLeadsService {
    constructor(private readonly qualifiedRepository: QualifiedLeadsRepository) {}

    async getQualifiedLeadsForDashboard(
        projectId: string,
        page: number = 1,
        limit: number = 10,
        search?: string,
    ): Promise<PaginatedDashboardResponseDto> {
        const offset = (page - 1) * limit;
        const { data, total } =
            await this.qualifiedRepository.getQualifiedLeadsForDashboard(
                projectId,
                offset,
                limit,
                search,
            )

        const mappedData = data.map((lead) => new QualifiedLeadDashboardDto(lead))

        return new PaginatedDashboardResponseDto(mappedData, total, page, limit)
    }
}