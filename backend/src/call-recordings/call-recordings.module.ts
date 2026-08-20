import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module';
import { CallRecordingsController } from './call-recordings.controller';
import { CallRecordingsRepository } from './call-recordings.repository';
import { CallRecordingsService } from './call-recordings.service';

@Module({
  imports: [ProjectsModule],
  controllers: [CallRecordingsController],
  providers: [CallRecordingsRepository, CallRecordingsService],
})
export class CallRecordingsModule {}
