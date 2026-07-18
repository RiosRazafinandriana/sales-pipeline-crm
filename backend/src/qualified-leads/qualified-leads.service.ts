import { Injectable } from "node_modules/@nestjs/common";
import { QualifiedLeadsRepository } from "./qualified-leads.repository";
import { QualifiedLeadDashboardDto } from "./dto/qualified-lead-dashboard.dto";
import { PaginatedDashboardResponseDto } from "./dto/paginated-dashboard-response.dto";

@Injectable()
export class QualifiedLeadsService {
    constructor(private readonly qualifiedRepository: QualifiedLeadsRepository){}

    async getQualifiedLeads(){
        return this.qualifiedRepository.getQualifiedLeads()
    }

    async countNewQualifiedLeads(){
        const count = await this.qualifiedRepository.countNewQualifiedLeads()
        return count ?? 0
    }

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