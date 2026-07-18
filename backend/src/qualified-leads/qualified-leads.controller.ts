import { Controller, Get, HttpException, HttpStatus } from "node_modules/@nestjs/common";
import { QualifiedLeadsService } from "./qualified-leads.service";
import { Public } from "src/auth/public.decorator";

@Public()
@Controller('api/qualifiedleads')
export class QualifiedLeadsController {
    constructor(private readonly qualifiedLeadsService: QualifiedLeadsService){}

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
}