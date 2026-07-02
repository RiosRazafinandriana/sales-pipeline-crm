import { Module } from '@nestjs/common';
import { UtilisateursController } from './utilisateurs.controller';
import { UtilisateursService } from './utilisateurs.service';
import { UtilisateursRepository } from './utilisateurs.repository';
import { AuthModule } from 'src/auth/auth.module';
import { SupabaseModule } from 'src/config/supabase.module';

@Module({
  imports: [
    AuthModule, 
    SupabaseModule
  ],
  controllers: [UtilisateursController],
  providers: [UtilisateursService, UtilisateursRepository],
  exports: [UtilisateursService],
})
export class UtilisateursModule {}
