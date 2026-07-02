import { Module } from '@nestjs/common';

import { HttpModule } from '@nestjs/axios';
import { ScheduleModule } from '@nestjs/schedule';
import { AutomationLogsService } from './automation-logs.service';
import { AutomationLogsController } from './automation-logs.controller';

import { AutomationLogsRepository } from './automation-logs.repository';

@Module({
  imports: [HttpModule, ScheduleModule.forRoot()],
  providers: [AutomationLogsService, AutomationLogsRepository],
  controllers: [AutomationLogsController],
})
export class AutomationLogsModule {}
