import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import { CommercialQuotesService } from './commercial-quotes.service';
import { CreateQuoteDto } from './dto/create-quote.dto';

@Controller('api/commercial/quotes')
@Roles('commercial')
@UseGuards(RolesGuard)
export class CommercialQuotesController {
  constructor(private readonly service: CommercialQuotesService) {}

  // création d'un devis pour un lead
  @Post('leads/:leadId')
  async createForLead(
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @Body() dto: CreateQuoteDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.service.createForLead(leadId, dto, user);
    return { success: true, data };
  }

  @Put(':quoteId')
  async updateDraft(
    @Param('quoteId', ParseUUIDPipe) quoteId: string,
    @Body() dto: CreateQuoteDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.service.updateDraft(quoteId, dto, user);
    return { success: true, data };
  }

  // télécharger le devis d'un lead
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

  @Get(':quoteId/public-link')
  async getPublicLink(
    @Param('quoteId', ParseUUIDPipe) quoteId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.service.getPublicLink(quoteId, user);
    return { success: true, data };
  }

  @Get(':quoteId/preview')
  async getPreview(
    @Param('quoteId', ParseUUIDPipe) quoteId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.service.getPreview(quoteId, user);
    return { success: true, data };
  }
}
