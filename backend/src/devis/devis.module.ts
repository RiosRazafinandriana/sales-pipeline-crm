import { Module } from '@nestjs/common';
import { DevisController } from './pipeline/devis.controller';
import { DevisService } from './pipeline/devis.service';
import { DevisRepository } from './pipeline/devis.repository';
import { AuthModule } from 'src/auth/auth.module';
import { SupabaseModule } from 'src/config/supabase.module';
import { ProjectsModule } from 'src/projects/projects.module';
import { CommercialQuotesController } from './quotes/commercial-quotes.controller';
import { CommercialQuotesRepository } from './quotes/commercial-quotes.repository';
import { CommercialQuotesService } from './quotes/commercial-quotes.service';
import { QuoteDocumentService } from './documents/quote-document.service';
import { QuoteTemplateController } from './templates/quote-template.controller';
import { QuoteTemplateRepository } from './templates/quote-template.repository';
import { QuoteTemplateService } from './templates/quote-template.service';
import { PublicQuotesController } from './public/public-quotes.controller';
import { PublicQuotesService } from './public/public-quotes.service';
import { PublicQuoteTokenResolver } from './public/public-quote-token.resolver';
import { KanbanModule } from 'src/kanban/kanban.module';
import { QuotePaymentsController } from './payments/quote-payments.controller';
import { QuotePaymentsRepository } from './payments/quote-payments.repository';
import { QuotePaymentsService } from './payments/quote-payments.service';

@Module({
  imports: [AuthModule, SupabaseModule, ProjectsModule, KanbanModule],
  controllers: [
    DevisController,
    CommercialQuotesController,
    QuoteTemplateController,
    PublicQuotesController,
    QuotePaymentsController,
  ],
  providers: [
    DevisService,
    DevisRepository,
    CommercialQuotesService,
    CommercialQuotesRepository,
    QuoteDocumentService,
    QuoteTemplateService,
    QuoteTemplateRepository,
    PublicQuotesService,
    PublicQuoteTokenResolver,
    QuotePaymentsRepository,
    QuotePaymentsService,
  ],
})
export class DevisModule {}
