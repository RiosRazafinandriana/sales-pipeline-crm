import { Module } from '@nestjs/common';
import { KanbanService } from './kanban.service';
import { KanbanController } from './kanban.controller';
import { KanbanRepository } from './kanban.repository';
import { ColumnResolver } from './columns/column.resolver';
import { NouveauColumnService } from './columns/nouveau/nouveau.service';
import { EnQualificationColumnService } from './columns/en-qualification/en-qualification.service';
import { DevisAEnvoyerColumnService } from './columns/devis-a-envoyer/devis-a-envoyer.service';

@Module({
  controllers: [KanbanController],
  providers: [
    KanbanService, 
    KanbanRepository, 
    ColumnResolver, 
    NouveauColumnService, 
    EnQualificationColumnService,
    DevisAEnvoyerColumnService
  ],
  exports: [KanbanService]
})
export class KanbanModule {}
