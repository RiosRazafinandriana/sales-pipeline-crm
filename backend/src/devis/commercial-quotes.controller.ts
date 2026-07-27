import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CommercialQuotesService } from './commercial-quotes.service';
import { CreateQuoteDto } from './dto/create-quote.dto';

@Controller('api/commercial/quotes')
@Roles('commercial')
@UseGuards(RolesGuard)
export class CommercialQuotesController {
  constructor(private readonly service: CommercialQuotesService) {}

  @Post('leads/:leadId')
  async createForLead(
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @Body() dto: CreateQuoteDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.service.createForLead(leadId, dto, user);
    return { success: true, data };
  }

  @Get(':quoteId/document')
  async download(
    @Param('quoteId', ParseUUIDPipe) quoteId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res() response: Response,
  ) {
    const file = await this.service.download(quoteId, user);
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.filename}"`,
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.end(file.content);
  }
}
