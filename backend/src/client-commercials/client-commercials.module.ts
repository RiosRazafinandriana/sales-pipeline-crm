import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { SupabaseModule } from 'src/config/supabase.module';
import { ClientCommercialsController } from './client-commercials.controller';
import { ClientCommercialsRepository } from './client-commercials.repository';
import { ClientCommercialsService } from './client-commercials.service';

@Module({
  imports: [SupabaseModule, AuthModule],
  controllers: [ClientCommercialsController],
  providers: [ClientCommercialsRepository, ClientCommercialsService],
})
export class ClientCommercialsModule {}
