import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DevisModule } from './devis/devis.module';
import { SupabaseModule } from './config/supabase.module';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { AuthGuard } from './auth/auth.guard';
import { QualifiedLeadsModule } from './qualified-leads/qualified-leads.module';
import { ProjectsModule } from './projects/projects.module';
import { KpiModule } from './kpi/kpi.module';
import { KanbanModule } from './kanban/kanban.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { InteractionsModule } from './interactions/interactions.module';
import { MailModule } from './mail-account/mail.module';
import { MailTemplatesModule } from './mail-templates/mail-templates.module';
import { ProjectServicesModule } from './project-services/project-services.module';
import { ClientCommercialsModule } from './client-commercials/client-commercials.module';
import { AppointmentsModule } from './appointments/appointments.module';
import { ScheduleModule } from '@nestjs/schedule';
import { FollowUpsModule } from './follow-ups/follow-ups.module';
import { CallRecordingsModule } from './call-recordings/call-recordings.module';
import { AdminUsersModule } from './admin-users/admin-users.module';
import { AdminProjectsModule } from './admin-projects/admin-projects.module';
import { LeadCaptureModule } from './lead-capture/lead-capture.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    DevisModule,
    SupabaseModule,
    AuthModule,
    QualifiedLeadsModule,
    ProjectsModule,
    KpiModule,
    KanbanModule,
    InteractionsModule,
    MailModule,
    MailTemplatesModule,
    ProjectServicesModule,
    ClientCommercialsModule,
    AppointmentsModule,
    FollowUpsModule,
    CallRecordingsModule,
    AdminUsersModule,
    AdminProjectsModule,
    LeadCaptureModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class AppModule {}
