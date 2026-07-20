import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DevisModule } from './devis/devis.module';
import { UtilisateursModule } from './utilisateurs/utilisateurs.module';
import { SupabaseModule } from './config/supabase.module';
import { ConfigModule } from 'node_modules/@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { APP_GUARD } from 'node_modules/@nestjs/core';
import { AuthGuard } from './auth/auth.guard';
import { AutomationLogsModule } from './automation/automation-logs.module';
import { QualifiedLeadsModule } from './qualified-leads/qualified-leads.module';
import { ProjectsModule } from './projects/projects.module';
import { KpiModule } from './kpi/kpi.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DevisModule,
    UtilisateursModule,
    SupabaseModule,
    AuthModule,
    AutomationLogsModule,
    QualifiedLeadsModule,
    ProjectsModule,
    KpiModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
  ],
})
export class AppModule {}
