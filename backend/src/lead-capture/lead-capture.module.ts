import { Module } from '@nestjs/common';
import { LeadCaptureController } from './lead-capture.controller';
import { LeadIngestionApiKeyGuard } from './lead-ingestion-api-key.guard';
import { LeadCaptureRepository } from './lead-capture.repository';
import { LeadCaptureService } from './lead-capture.service';

@Module({
  controllers: [LeadCaptureController],
  providers: [
    LeadCaptureService,
    LeadCaptureRepository,
    LeadIngestionApiKeyGuard,
  ],
})
export class LeadCaptureModule {}
