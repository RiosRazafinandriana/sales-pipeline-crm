import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import {
  CommercialQuotesRepository,
  type PublicQuoteRecord,
} from '../quotes/commercial-quotes.repository';

/**
 * Résolution d'un devis à partir de son jeton public.
 *
 * Extrait de `PublicQuotesService` pour être partagé avec le tunnel de
 * signature : dupliquer une vérification de jeton et d'expiration ferait courir
 * le risque que les deux copies divergent, et donc qu'un chemin d'accès reste
 * ouvert alors que l'autre a été durci.
 */
@Injectable()
export class PublicQuoteTokenResolver {
  constructor(private readonly repository: CommercialQuotesRepository) {}

  async requireByToken(token: string): Promise<PublicQuoteRecord> {
    const quote = await this.repository.findByPublicTokenHash(
      hashPublicQuoteToken(token),
    );

    if (!quote) {
      throw new NotFoundException('Lien de devis invalide.');
    }

    if (quote.public_token_expires_at) {
      const expiresAt = new Date(quote.public_token_expires_at);
      if (
        !Number.isNaN(expiresAt.getTime()) &&
        expiresAt.getTime() < Date.now()
      ) {
        throw new ForbiddenException('Ce lien de devis a expiré.');
      }
    }

    return quote;
  }
}

export function hashPublicQuoteToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function resolveQuoteLead(quote: PublicQuoteRecord) {
  return Array.isArray(quote.qualified_leads)
    ? (quote.qualified_leads[0] ?? null)
    : quote.qualified_leads;
}
