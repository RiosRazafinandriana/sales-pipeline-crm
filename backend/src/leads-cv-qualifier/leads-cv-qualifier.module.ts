import { Module } from '@nestjs/common';
import { LeadsCvQualifierController } from './leads-cv-qualifier.controller';
import { LeadsCvQualifierService } from './leads-cv-qualifier.service';
import { LeadsCvQualifierRepository } from './leads-cv-qualifier.repository';
import { AuthModule } from 'src/auth/auth.module';
import { SupabaseModule } from 'src/config/supabase.module';

@Module({
  imports: [
    AuthModule, 
    SupabaseModule
  ],
  controllers: [LeadsCvQualifierController],
  providers: [LeadsCvQualifierService, LeadsCvQualifierRepository],
  exports: [LeadsCvQualifierService],
})
export class LeadsCvQualifierModule {}
