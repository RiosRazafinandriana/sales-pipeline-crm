import { Controller, Get, HttpException, HttpStatus, UseGuards } from "@nestjs/common";
import { Roles } from "src/auth/roles.decorator";
import { RolesGuard } from "src/auth/roles.guard";
import { CommercialQualifiedLeadsService } from "./commercial-qualified-leads.service";

@UseGuards(RolesGuard)
@Roles('commercial')
@Controller('api/commercial/qualifiedleads')
export class CommercialQualifiedLeadsController {
    constructor(private readonly qualifiedLeadsService: CommercialQualifiedLeadsService) {}

    @Get('dashboard')
    async getQualifiedLeadsForDashboard(){
        try {
            return 'Bonjour commercial'
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : String(error);
            throw new HttpException(
            { success: false, error: message },
            HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }
}