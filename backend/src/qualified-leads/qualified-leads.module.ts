import { Module } from '@nestjs/common';
import { ClientQualifiedLeadsController } from './client-qualified-leads.controller';
import { QualifiedLeadsRepository } from './qualified-leads.repository';
import { ClientQualifiedLeadsService } from './client-qualified-leads.service';

@Module({
    controllers: [ClientQualifiedLeadsController],
    providers: [QualifiedLeadsRepository, ClientQualifiedLeadsService],
    exports: [ClientQualifiedLeadsService],
})
export class QualifiedLeadsModule {}
