import { Module } from '@nestjs/common';
import { KanbanService } from './kanban.service';
import { KanbanController } from './kanban.controller';
import { KanbanRepository } from './kanban.repository';

@Module({
  controllers: [KanbanController],
  providers: [KanbanService, KanbanRepository],
  exports: [KanbanService]
})
export class KanbanModule {}
