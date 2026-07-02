import { Module } from '@nestjs/common';
import { DevisController } from './devis.controller';
import { DevisService } from './devis.service';
import { DevisRepository } from './devis.repository';
import { AuthModule } from 'src/auth/auth.module';
import { SupabaseModule } from 'src/config/supabase.module';

@Module({
  imports: [
    AuthModule,
    SupabaseModule
  ],
  controllers: [DevisController],
  providers: [DevisService, DevisRepository],
  exports: [DevisService],
})
export class DevisModule {}
