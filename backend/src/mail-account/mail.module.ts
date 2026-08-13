import { Module } from '@nestjs/common';
import {
  MailController,
  ProjectMailAccountsController,
} from './mail.controller';
import { MailService } from './mail.service';
import { MailRepository } from './mail.repository';
import { SupabaseModule } from 'src/config/supabase.module';
import { InteractionsModule } from 'src/interactions/interactions.module';
import { ProjectsModule } from 'src/projects/projects.module';

@Module({
  imports: [SupabaseModule, InteractionsModule, ProjectsModule],
  controllers: [MailController, ProjectMailAccountsController],
  providers: [MailService, MailRepository],
  exports: [MailService],
})
export class MailModule {}
