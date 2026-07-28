import { Module } from '@nestjs/common';
import { DevisController } from './pipeline/devis.controller';
import { DevisService } from './pipeline/devis.service';
import { DevisRepository } from './pipeline/devis.repository';
import { AuthModule } from 'src/auth/auth.module';
import { SupabaseModule } from 'src/config/supabase.module';
import { ProjectsModule } from 'src/projects/projects.module';
import { StateModule } from 'src/domain/state/state.module';
import { CommercialQuotesController } from './quotes/commercial-quotes.controller';
import { CommercialQuotesRepository } from './quotes/commercial-quotes.repository';
import { CommercialQuotesService } from './quotes/commercial-quotes.service';
import { QuoteDocumentService } from './documents/quote-document.service';
import { QuoteTemplateController } from './templates/quote-template.controller';
import { QuoteTemplateRepository } from './templates/quote-template.repository';
import { QuoteTemplateService } from './templates/quote-template.service';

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
