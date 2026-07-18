import { Controller, Get, Query, HttpException, HttpStatus, UseGuards } from '@nestjs/common';
import { LeadsCvQualifierService } from './leads-cv-qualifier.service';
import { GetLeadsQueryDto } from './dto/get-leads-query.dto';
import { LeadsFilters } from './interfaces/leads-filter.interface';
import { RolesGuard } from 'src/auth/roles.guard';
import { Roles } from 'src/auth/roles.decorator';

@Controller('api/leadscvqualifier')
@Roles('client')
@UseGuards(RolesGuard)
export class LeadsCvQualifierController {
  constructor(private readonly leadsCvQualifierService: LeadsCvQualifierService) {}

  @Get()
  async findAll(@Query() query: GetLeadsQueryDto) {
    try {
      const page = query.page || 1;
      const limit = query.limit || 10;
      
      const filters: LeadsFilters = {
        search: query.search,
        devisStatus: query.devisStatus,
        minPrice: query.minPrice,
        maxPrice: query.maxPrice
      }
      
      const data = await this.leadsCvQualifierService.getAllLeadsCvQualifier(
        page,
        limit,
        filters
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

  @Get('new/count')
  async getNewCount() {
    try {
      const data = await this.leadsCvQualifierService.getNewLeadsCount();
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
