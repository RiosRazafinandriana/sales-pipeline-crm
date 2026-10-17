import { Body, Controller, Get, Param, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from 'src/auth/public.decorator';
import {
  CurrentRequestContext,
  type RequestContext,
} from 'src/common/http/request-context.decorator';
import { PublicQuotesService } from './public-quotes.service';
import { RejectPublicQuoteDto } from './dto/public-quote-decision.dto';

@Public()
@Controller('api/public/quotes')
export class PublicQuotesController {
  constructor(private readonly service: PublicQuotesService) {}

  @Get(':token')
  async getQuote(@Param('token') token: string) {
    const data = await this.service.getQuoteByToken(token);
    return { success: true, data };
  }

  @Get(':token/document')
  async download(@Param('token') token: string, @Res() response: Response) {
    const file = await this.service.download(token);
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader(
      'Content-Disposition',
      `inline; filename="${file.filename}"`,
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.end(file.content);
  }

  @Post(':token/reject')
  async reject(
    @Param('token') token: string,
    @Body() dto: RejectPublicQuoteDto,
    @CurrentRequestContext() context: RequestContext,
  ) {
    const data = await this.service.reject(token, dto.reason, context);
    return { success: true, data };
  }

  @Post(':token/accept')
  async accept(
    @Param('token') token: string,
    @CurrentRequestContext() context: RequestContext,
  ) {
    const data = await this.service.accept(token, context);
    return { success: true, data };
  }
}
