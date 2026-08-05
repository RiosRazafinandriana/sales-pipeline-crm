import { Module } from '@nestjs/common';

import { HttpModule } from '@nestjs/axios';
import { ScheduleModule } from '@nestjs/schedule';
import { ProjectsModule } from 'src/projects/projects.module';
import { AutomationLogsService } from './automation-logs.service';
import { AutomationLogsController } from './automation-logs.controller';
import { AutomationDayService } from './automation-day.service';
import { AutomationsController } from './automations.controller';

import { AutomationLogsRepository } from './automation-logs.repository';

@Module({
  imports: [HttpModule, ScheduleModule.forRoot(), ProjectsModule],
  providers: [
    AutomationLogsService,
    AutomationDayService,
    AutomationLogsRepository,
  ],
  controllers: [AutomationLogsController, AutomationsController],
})
export class AutomationLogsModule {}
