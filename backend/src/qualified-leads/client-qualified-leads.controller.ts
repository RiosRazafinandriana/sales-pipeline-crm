import { Controller, Get, HttpException, HttpStatus, UseGuards, Query } from "@nestjs/common";
import { ClientQualifiedLeadsService } from "./client-qualified-leads.service";
import { RolesGuard } from "src/auth/roles.guard";
import { Roles } from "src/auth/roles.decorator";
import { GetDashboardQueryDto } from "./dto/get-dashboard-query.dto";

@UseGuards(RolesGuard)
@Roles('client')
@Controller('api/client/qualifiedleads')
export class ClientQualifiedLeadsController {
    constructor(private readonly qualifiedLeadsService: ClientQualifiedLeadsService){}

    @Get()
    async getQualifiedLeads() {
        try {
            const data = await this.qualifiedLeadsService.getQualifiedLeads()
            return { success: true, data }
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : String(error);
            throw new HttpException(
            { success: false, error: message },
            HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    @Get('new/count')
    async countNewQualifiedLeads() {
        try {
            const count = await this.qualifiedLeadsService.countNewQualifiedLeads()
            return { success: true, data: { count } }
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : String(error);
            throw new HttpException(
            { success: false, error: message },
            HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    @Get('dashboard')
    async getQualifiedLeadsForDashboard(@Query() query: GetDashboardQueryDto) {
        try {
            const page = query.page || 1;
            const limit = query.limit || 10;
            const data = await this.qualifiedLeadsService.getQualifiedLeadsForDashboard(
                query.projectId,
                page,
                limit,
                query.search,
            )
            return { success: true, data }
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : String(error);
            throw new HttpException(
            { success: false, error: message },
            HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }
}