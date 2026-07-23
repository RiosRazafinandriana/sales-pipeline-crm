import { Module } from '@nestjs/common';
import { ClientQualifiedLeadsController } from './client-qualified-leads.controller';
import { QualifiedLeadsRepository } from './qualified-leads.repository';
import { ClientQualifiedLeadsService } from './client-qualified-leads.service';
import { CommercialQualifiedLeadsController } from './commercial-qualified-leads.controller';
import { CommercialQualifiedLeadsService } from './commercial-qualified-leads.service';

@Module({
    controllers: [ClientQualifiedLeadsController, CommercialQualifiedLeadsController],
    providers: [QualifiedLeadsRepository, ClientQualifiedLeadsService, CommercialQualifiedLeadsService],
    exports: [ClientQualifiedLeadsService, CommercialQualifiedLeadsService],
})
export class QualifiedLeadsModule {}
