import { Module } from '@nestjs/common';
import { ProjectsModule } from 'src/projects/projects.module';
import { SupabaseModule } from 'src/config/supabase.module';
import { ProjectServicesController } from './project-services.controller';
import { ProjectServicesRepository } from './project-services.repository';
import { ProjectServicesService } from './project-services.service';

@Module({
  imports: [SupabaseModule, ProjectsModule],
  controllers: [ProjectServicesController],
  providers: [
    ProjectServicesRepository,
    ProjectServicesService,
  ],
  exports: [ProjectServicesService],
})
export class ProjectServicesModule {}