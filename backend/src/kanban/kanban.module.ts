import { Module } from '@nestjs/common';
import { KanbanService } from './kanban.service';
import { KanbanController } from './kanban.controller';
import { KanbanRepository } from './kanban.repository';
import { ColumnResolver } from './columns/column.resolver';
import { NouveauColumnService } from './columns/nouveau/nouveau.service';
import { EnQualificationColumnService } from './columns/en-qualification/en-qualification.service';
import { DevisAEnvoyerColumnService } from './columns/devis-a-envoyer/devis-a-envoyer.service';
import { ARecontacterColumnService } from './columns/a_recontacter/a-recontacter.service';
import { DevisEnvoyeColumnService } from './columns/devis-envoye/devis-envoye.service';
import { AReponduColumnService } from './columns/a-repondu/a-repondu.service';
import { ARelancerColumnService } from './columns/a-relancer/a-relancer.service';
import { ProjectsModule } from 'src/projects/projects.module';
import { KanbanRealtimeService } from './kanban-realtime.service';
import { KanbanTransitionService } from './kanban-transition.service';
import { InteractionsModule } from 'src/interactions/interactions.module';

@Module({
  imports: [ProjectsModule, InteractionsModule],
  controllers: [KanbanController],
  providers: [
    KanbanService,
    KanbanRepository,
    ColumnResolver,
    KanbanTransitionService,
    NouveauColumnService,
    EnQualificationColumnService,
    DevisAEnvoyerColumnService,
    ARecontacterColumnService,
    DevisEnvoyeColumnService,
    AReponduColumnService,
    ARelancerColumnService,
    KanbanRealtimeService,
  ],
  exports: [KanbanService, KanbanTransitionService],
})
export class KanbanModule {}
