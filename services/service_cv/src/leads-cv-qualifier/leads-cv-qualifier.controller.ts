import { Controller, Get, Query, HttpException, HttpStatus } from '@nestjs/common';
import { LeadsCvQualifierService } from './leads-cv-qualifier.service';
import { PaginationQueryDto } from './dto/pagination-query.dto';

@Controller('api/leadscvqualifier')
export class LeadsCvQualifierController {
  constructor(private readonly leadsCvQualifierService: LeadsCvQualifierService) {}

  @Get()
  async findAll(@Query() query: PaginationQueryDto) {
    try {
      const page = query.page || 1;
      const limit = query.limit || 10;
      const data = await this.leadsCvQualifierService.getAllLeadsCvQualifier(
        page,
        limit,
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
