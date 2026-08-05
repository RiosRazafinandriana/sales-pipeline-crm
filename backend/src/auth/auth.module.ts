import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { SupabaseModule } from 'src/config/supabase.module';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthRepository } from './auth.repository';
import { AuthService } from './auth.service';
import { RolesGuard } from './roles.guard';

@Module({
  imports: [
    SupabaseModule,
    // global: true → JwtService dispo dans tout l'app, y compris pour
    // l'AuthGuard enregistré en APP_GUARD depuis AppModule.
    // Secrets/expiration passés explicitement à chaque sign/verify (2 secrets).
    JwtModule.register({ global: true }),
  ],
  controllers: [AuthController],
  providers: [AuthGuard, RolesGuard, AuthService, AuthRepository],
  // AuthRepository est exporté pour que les modules qui créent ou modifient un
  // compte (portail client : gestion des commerciaux) réutilisent les
  // primitives d'auth au lieu de les redupliquer.
  exports: [AuthGuard, RolesGuard, AuthRepository],
})
export class AuthModule {}
