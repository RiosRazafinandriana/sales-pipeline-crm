import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { ProjectsModule } from 'src/projects/projects.module';
import { SupabaseModule } from 'src/config/supabase.module';
import { MailTemplateController } from './mail-template.controller';
import { MailTemplateRepository } from './mail-template.repository';
import { MailTemplateService } from './mail-template.service';

@Module({
  imports: [AuthModule, SupabaseModule, ProjectsModule],
  controllers: [MailTemplateController],
  providers: [MailTemplateRepository, MailTemplateService],
  exports: [MailTemplateService],
})
export class MailTemplatesModule {}
