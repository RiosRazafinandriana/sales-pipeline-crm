import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import { RecordQuotePaymentDto } from './dto/record-quote-payment.dto';
import { QuotePaymentsService } from './quote-payments.service';

@Controller('api/commercial/quotes/:quoteId/payments')
@Roles('commercial')
@UseGuards(RolesGuard)
export class QuotePaymentsController {
  constructor(private readonly service: QuotePaymentsService) {}

  @Get()
  async getSummary(
    @Param('quoteId', ParseUUIDPipe) quoteId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      data: await this.service.getSummary(quoteId, user),
    };
  }

  @Post()
  async record(
    @Param('quoteId', ParseUUIDPipe) quoteId: string,
    @Body() dto: RecordQuotePaymentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      data: await this.service.record(quoteId, dto, user),
    };
  }
}
