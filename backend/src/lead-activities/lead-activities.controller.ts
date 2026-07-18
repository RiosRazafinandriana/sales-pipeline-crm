import { BadRequestException, Controller, Get, HttpException, HttpStatus, Query, UseGuards } from "node_modules/@nestjs/common";
import { Roles } from "src/auth/roles.decorator";
import { RolesGuard } from "src/auth/roles.guard";
import { LeadActivitiesService } from "./lead-activities.service";

const ALLOWED_PERIODS = ['7_jours', 'cette_semaine', '30_jours'] as const;

type LeadActivitiesPeriod = (typeof ALLOWED_PERIODS)[number];

@Controller('api/leadactivities')
@Roles('client')
@UseGuards(RolesGuard)
export class LeadActivitiesController {
    constructor(private readonly leadActivitiesService: LeadActivitiesService){}

    @Get()
    async getLeadActivitiesCountPerType(
        @Query('period') period: string = '7_jours',
    ) {
        if (!ALLOWED_PERIODS.includes(period as LeadActivitiesPeriod)) {
            throw new BadRequestException(
                `Le paramètre period doit être l'une des valeurs suivantes : ${ALLOWED_PERIODS.join(', ')}`,
            );
        }

        try {
            const data = await this.leadActivitiesService.getLeadActivitiesCountPerType(
                period as LeadActivitiesPeriod,
            );

            return { success: true, data };

        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : String(error);
            throw new HttpException(
            { success: false, error: message },
            HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }
}