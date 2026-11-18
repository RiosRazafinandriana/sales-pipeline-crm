import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { Public } from 'src/auth/public.decorator';
import {
  CurrentRequestContext,
  type RequestContext,
} from 'src/common/http/request-context.decorator';
import { CreateIntegratedLeadDto } from './dto/create-integrated-lead.dto';
import { LeadCaptureService } from './lead-capture.service';
import { LeadIngestionApiKeyGuard } from './lead-ingestion-api-key.guard';

@Public()
@UseGuards(LeadIngestionApiKeyGuard)
@Controller('api/integrations/projects/:projectSlug/leads')
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
export class LeadCaptureController {
  constructor(private readonly service: LeadCaptureService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Param('projectSlug') projectSlug: string,
    @Body() dto: CreateIntegratedLeadDto,
    @CurrentRequestContext() context: RequestContext,
  ) {
    const data = await this.service.capture(projectSlug, dto, context);
    return { success: true, data };
  }
}
