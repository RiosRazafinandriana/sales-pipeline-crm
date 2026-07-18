import { Global, Module } from '@nestjs/common';
import { supabaseProviders } from './supabase.providers';

@Global()
@Module({
  providers: [...supabaseProviders],
  exports: [...supabaseProviders],
})
export class SupabaseModule {}
