import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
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
import {
  SignatureAdminController,
  SignatureController,
  SignatureVerificationController,
} from './signature/signature.controller';
import { SignatureService } from './signature/signature.service';
import { SignatureRepository } from './signature/signature.repository';
import { SignatureAuditService } from './signature/signature-audit.service';
import { SignatureAuditRepository } from './signature/signature-audit.repository';
import { SignatureMailerService } from './signature/signature-mailer.service';
import { SignedDocumentService } from './signature/signed-document.service';
import { EvidenceDocumentService } from './signature/evidence-document.service';
import { TimestampService } from './signature/timestamp.service';
import { KanbanModule } from 'src/kanban/kanban.module';
import { QuotePaymentsController } from './payments/quote-payments.controller';
import { QuotePaymentsRepository } from './payments/quote-payments.repository';
import { QuotePaymentsService } from './payments/quote-payments.service';

@Module({
  imports: [
    AuthModule,
    SupabaseModule,
    ProjectsModule,
    KanbanModule,
    // Quota par défaut du tunnel de signature. Le garde n'est appliqué que sur
    // `SignatureController`, les autres routes de l'API restent inchangées.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 30 }]),
  ],
  controllers: [
    DevisController,
    CommercialQuotesController,
    QuoteTemplateController,
    PublicQuotesController,
    SignatureController,
    SignatureVerificationController,
    SignatureAdminController,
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
    SignatureService,
    SignatureRepository,
    SignatureAuditService,
    SignatureAuditRepository,
    SignatureMailerService,
    SignedDocumentService,
    EvidenceDocumentService,
    TimestampService,
    QuotePaymentsRepository,
    QuotePaymentsService,
  ],
})
export class DevisModule {}
