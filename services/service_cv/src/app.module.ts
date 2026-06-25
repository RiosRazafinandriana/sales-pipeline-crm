import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { LeadsCvQualifierModule } from './leads-cv-qualifier/leads-cv-qualifier.module';
import { DevisModule } from './devis/devis.module';
import { UtilisateursModule } from './utilisateurs/utilisateurs.module';
import { SupabaseModule } from './config/supabase.module';
import { ConfigModule } from 'node_modules/@nestjs/config';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    LeadsCvQualifierModule,
    DevisModule,
    UtilisateursModule,
    SupabaseModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
