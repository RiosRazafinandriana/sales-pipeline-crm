import { Module } from '@nestjs/common';
import { KanbanModule } from 'src/kanban/kanban.module';
import { MailModule } from 'src/mail-account/mail.module';
import { ProjectsModule } from 'src/projects/projects.module';
import { FollowUpsController } from './follow-ups.controller';
import { FollowUpsRepository } from './follow-ups.repository';
import { FollowUpsService } from './follow-ups.service';

@Module({
  imports: [ProjectsModule, MailModule, KanbanModule],
  controllers: [FollowUpsController],
  providers: [FollowUpsService, FollowUpsRepository],
  exports: [FollowUpsService],
})
export class FollowUpsModule {}
