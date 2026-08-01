import { Module } from '@nestjs/common';
import { ProjectsModule } from 'src/projects/projects.module';
import { KpiController } from './kpi.controller';
import { KpiRepository } from './kpi.repository';
import { KpiService } from './kpi.service';

@Module({
  imports: [ProjectsModule],
  controllers: [KpiController],
  providers: [KpiRepository, KpiService],
  exports: [KpiService],
})
export class KpiModule {}
