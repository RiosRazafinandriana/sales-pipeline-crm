import { Module } from '@nestjs/common';
import { DevisController } from './devis.controller';
import { DevisService } from './devis.service';
import { DevisRepository } from './devis.repository';
import { AuthModule } from 'src/auth/auth.module';
import { SupabaseModule } from 'src/config/supabase.module';
import { ProjectsModule } from 'src/projects/projects.module';
import { StateModule } from 'src/domain/state/state.module';
import { CommercialQuotesController } from './commercial-quotes.controller';
import { CommercialQuotesRepository } from './commercial-quotes.repository';
import { CommercialQuotesService } from './commercial-quotes.service';
import { QuoteDocumentService } from './quote-document.service';
import { QuoteTemplateController } from './quote-template.controller';
import { QuoteTemplateRepository } from './quote-template.repository';
import { QuoteTemplateService } from './quote-template.service';

@Module({
  imports: [AuthModule, SupabaseModule, ProjectsModule, StateModule],
  controllers: [
    DevisController,
    CommercialQuotesController,
    QuoteTemplateController,
  ],
  providers: [
    DevisService,
    DevisRepository,
    CommercialQuotesService,
    CommercialQuotesRepository,
    QuoteDocumentService,
    QuoteTemplateService,
    QuoteTemplateRepository,
  ],
  exports: [DevisService],
})
export class DevisModule {}
