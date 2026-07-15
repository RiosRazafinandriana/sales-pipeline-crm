import { Module } from '@nestjs/common';
import { QualifiedLeadsController } from './qualified-leads.controller';
import { QualifiedLeadsRepository } from './qualified-leads.repository';
import { QualifiedLeadsService } from './qualified-leads.service';

@Module({
    controllers: [QualifiedLeadsController],
    providers: [QualifiedLeadsRepository, QualifiedLeadsService],
    exports: [QualifiedLeadsService],
})
export class QualifiedLeadsModule {}
