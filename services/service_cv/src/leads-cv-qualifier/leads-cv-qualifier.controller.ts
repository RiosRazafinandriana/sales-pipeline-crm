import { Controller, Get, HttpException, HttpStatus } from '@nestjs/common';
import { LeadsCvQualifierService } from './leads-cv-qualifier.service';

@Controller('api/leadscvqualifier')
export class LeadsCvQualifierController {
  constructor(private readonly leadsCvQualifierService: LeadsCvQualifierService) {}

  @Get()
  async findAll() {
    try {
      const data = await this.leadsCvQualifierService.getAllLeadsCvQualifier();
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
