import { Module } from '@nestjs/common';
import { MailModule } from 'src/mail-account/mail.module';
import { ProjectsModule } from 'src/projects/projects.module';
import { SupabaseModule } from 'src/config/supabase.module';
import { AppointmentsController } from './appointments.controller';
import { AppointmentsRepository } from './appointments.repository';
import { AppointmentsService } from './appointments.service';
import { GoogleCalendarService } from './google-calendar.service';

@Module({
  imports: [SupabaseModule, ProjectsModule, MailModule],
  controllers: [AppointmentsController],
  providers: [
    AppointmentsService,
    AppointmentsRepository,
    GoogleCalendarService,
  ],
  exports: [AppointmentsService],
})
export class AppointmentsModule {}
