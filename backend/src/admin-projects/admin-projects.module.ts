import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SupabaseModule } from '../config/supabase.module';
import { AdminProjectsController } from './admin-projects.controller';
import { AdminProjectsRepository } from './admin-projects.repository';
import { AdminProjectsService } from './admin-projects.service';

@Module({
  imports: [SupabaseModule, AuthModule],
  controllers: [AdminProjectsController],
  providers: [AdminProjectsRepository, AdminProjectsService],
})
export class AdminProjectsModule {}
