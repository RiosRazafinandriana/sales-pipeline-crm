import { Module } from '@nestjs/common';
import { LeadsCvQualifierController } from './leads-cv-qualifier.controller';
import { LeadsCvQualifierService } from './leads-cv-qualifier.service';
import { LeadsCvQualifierRepository } from './leads-cv-qualifier.repository';

@Module({
  controllers: [LeadsCvQualifierController],
  providers: [LeadsCvQualifierService, LeadsCvQualifierRepository],
  exports: [LeadsCvQualifierService],
})
export class LeadsCvQualifierModule {}
