import { Module } from '@nestjs/common';
import { KanbanService } from './kanban.service';
import { KanbanController } from './kanban.controller';
import { KanbanRepository } from './kanban.repository';
import { StateModule } from '../domain/state/state.module';
import { ColumnResolver } from './columns/column.resolver';
import { NouveauColumnService } from './columns/nouveau/nouveau.service';
import { EnQualificationColumnService } from './columns/en-qualification/en-qualification.service';

@Module({
  imports: [StateModule],
  controllers: [KanbanController],
  providers: [
    KanbanService, 
    KanbanRepository, 
    ColumnResolver, 
    NouveauColumnService, 
    EnQualificationColumnService],
  exports: [KanbanService]
})
export class KanbanModule {}
