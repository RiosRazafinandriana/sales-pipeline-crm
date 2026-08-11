import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';

const QUOTE_DOCUMENTS_BUCKET = 'quote-documents';
const SIGNATURE_ASSETS_BUCKET = 'quote-signature-assets';

export type QuoteSignatureStatus =
  | 'pending'
  | 'identified'
  | 'otp_sent'
  | 'signed'
  | 'refused'
  | 'expired'
  | 'legacy';

export interface QuoteSignatureRecord {
  id: string;
  devis_id: string;
  project_id: string;
  status: QuoteSignatureStatus;
  signer_full_name: string | null;
  signer_role: string | null;
  signer_email: string | null;
  signer_phone_last4: string | null;
  consent_text: string | null;
  handwritten_mention: string | null;
  signature_image_path: string | null;
  source_document_path: string | null;
  source_document_sha256: string | null;
  signed_document_path: string | null;
  signed_document_sha256: string | null;
  evidence_document_path: string | null;
  evidence_document_sha256: string | null;
  otp_hash: string | null;
  otp_expires_at: string | null;
  otp_attempts: number;
  otp_sent_count: number;
  otp_channel: 'email' | 'sms' | null;
  signed_at: string | null;
  tsa_token: string | null;
  tsa_authority: string | null;
  tsa_generated_at: string | null;
  events_head_hash: string | null;
  created_at: string;
  updated_at: string;
}

const SIGNATURE_COLUMNS = `
  id, devis_id, project_id, status,
  signer_full_name, signer_role, signer_email, signer_phone_last4,
  consent_text, handwritten_mention, signature_image_path,
  source_document_path, source_document_sha256,
  signed_document_path, signed_document_sha256,
  evidence_document_path, evidence_document_sha256,
  otp_hash, otp_expires_at, otp_attempts, otp_sent_count, otp_channel,
  signed_at, tsa_token, tsa_authority, tsa_generated_at,
  events_head_hash, created_at, updated_at
`;

export interface CreateSignatureInput {
  devisId: string;
  projectId: string;
  signerEmail: string | null;
  sourceDocumentPath: string | null;
  status?: QuoteSignatureStatus;
}

/**
 * Sous-ensemble modifiable : `devis_id` et `project_id` ne changent jamais.
 *
 * Les six colonnes probatoires (`source_*`, `signed_*`, `evidence_*`) restent
 * volontairement présentes ici : `confirm()` renseigne la première et `seal()`
 * les suivantes, ces écritures initiales sont légitimes. Ce que le type ne peut
 * pas exprimer, c'est qu'elles sont à écriture unique ; c'est le trigger
 * `quote_signatures_evidence_no_rewrite` qui l'impose, et lui seul le peut,
 * puisque la clé service_role contourne la RLS. Une seconde écriture avec une
 * valeur différente lève une `restrict_violation` côté base.
 */
export type SignaturePatch = Partial<
  Omit<QuoteSignatureRecord, 'id' | 'devis_id' | 'project_id' | 'created_at'>
>;

@Injectable()
export class SignatureRepository {
  private readonly logger = new Logger(SignatureRepository.name);

  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async findByDevisId(devisId: string): Promise<QuoteSignatureRecord | null> {
    const { data, error } = await this.supabase
      .from('quote_signatures')
      .select(SIGNATURE_COLUMNS)
      .eq('devis_id', devisId)
      .maybeSingle();

    if (error) {
      this.fail(
        'findByDevisId',
        `${devisId}: ${error.message}`,
        "Le suivi de signature de ce devis n'a pas pu être lu.",
      );
    }

    return data ?? null;
  }

  async findById(id: string): Promise<QuoteSignatureRecord | null> {
    const { data, error } = await this.supabase
      .from('quote_signatures')
      .select(SIGNATURE_COLUMNS)
      .eq('id', id)
      .maybeSingle();

    if (error) {
      this.fail(
        'findById',
        `${id}: ${error.message}`,
        "Cette signature n'a pas pu être lue.",
      );
    }

    return data ?? null;
  }

  async create(input: CreateSignatureInput): Promise<QuoteSignatureRecord> {
    const { data, error } = await this.supabase
      .from('quote_signatures')
      .insert({
        devis_id: input.devisId,
        project_id: input.projectId,
        signer_email: input.signerEmail,
        source_document_path: input.sourceDocumentPath,
        status: input.status ?? 'pending',
      })
      .select(SIGNATURE_COLUMNS)
      .single();

    if (error) {
      this.fail(
        'create',
        `${input.devisId}: ${error.message}`,
        "Le processus de signature n'a pas pu être ouvert.",
      );
    }

    return data;
  }

  async update(
    id: string,
    patch: SignaturePatch,
  ): Promise<QuoteSignatureRecord> {
    const { data, error } = await this.supabase
      .from('quote_signatures')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select(SIGNATURE_COLUMNS)
      .single();

    if (error) {
      this.fail(
        'update',
        `${id}: ${error.message}`,
        "Le processus de signature n'a pas pu être mis à jour.",
      );
    }

    return data;
  }

  /**
   * Consomme une tentative de vérification d'OTP de façon atomique.
   *
   * Le compteur est incrémenté en base et non lu-puis-réécrit : deux requêtes
   * concurrentes verraient sinon la même valeur de départ et permettraient de
   * dépasser le plafond de tentatives.
   */
  async consumeOtpAttempt(id: string): Promise<number> {
    // Le client Supabase n'est pas généré à partir du schéma : `rpc` renvoie
    // `any`. L'annotation est faite ici, à la frontière, plutôt que laissée se
    // propager dans le service.
    const { data, error } = (await this.supabase.rpc(
      'increment_quote_signature_otp_attempts',
      { p_signature_id: id },
    )) as { data: number | null; error: PostgrestError | null };

    if (error) {
      this.fail(
        'consumeOtpAttempt',
        `${id}: ${error.message}`,
        "La tentative de validation n'a pas pu être enregistrée.",
      );
    }

    return Number(data);
  }

  async downloadDocument(path: string): Promise<Buffer> {
    const { data, error } = await this.supabase.storage
      .from(QUOTE_DOCUMENTS_BUCKET)
      .download(path);

    if (error || !data) {
      this.fail(
        'downloadDocument',
        `${path}: ${error?.message ?? 'contenu vide'}`,
        "Le document du devis n'a pas pu être récupéré.",
      );
    }

    return Buffer.from(await data.arrayBuffer());
  }

  async uploadDocument(path: string, content: Buffer): Promise<void> {
    const { error } = await this.supabase.storage
      .from(QUOTE_DOCUMENTS_BUCKET)
      .upload(path, content, {
        contentType: 'application/pdf',
        cacheControl: '3600',
        // Un document signé ne se remplace pas : une collision signale une
        // double signature, qui doit échouer bruyamment.
        upsert: false,
      });

    if (error) {
      this.fail(
        'uploadDocument',
        `${path}: ${error.message}`,
        "Le document signé n'a pas pu être archivé.",
      );
    }
  }

  /**
   * Relit le tracé archivé. Nécessaire à la régénération d'un scellement
   * interrompu : le tracé n'est présent qu'en mémoire pendant `confirm()`, et
   * une reprise ultérieure n'a plus que le fichier pour le retrouver.
   */
  async downloadSignatureImage(path: string): Promise<Buffer> {
    const { data, error } = await this.supabase.storage
      .from(SIGNATURE_ASSETS_BUCKET)
      .download(path);

    if (error || !data) {
      this.fail(
        'downloadSignatureImage',
        `${path}: ${error?.message ?? 'contenu vide'}`,
        "Le tracé de signature n'a pas pu être récupéré.",
      );
    }

    return Buffer.from(await data.arrayBuffer());
  }

  async uploadSignatureImage(path: string, content: Buffer): Promise<void> {
    const { error } = await this.supabase.storage
      .from(SIGNATURE_ASSETS_BUCKET)
      .upload(path, content, {
        contentType: 'image/png',
        cacheControl: '3600',
        upsert: false,
      });

    if (error) {
      this.fail(
        'uploadSignatureImage',
        `${path}: ${error.message}`,
        "Le tracé de signature n'a pas pu être archivé.",
      );
    }
  }

  async removeDocuments(paths: string[]): Promise<void> {
    if (paths.length === 0) return;

    const { error } = await this.supabase.storage
      .from(QUOTE_DOCUMENTS_BUCKET)
      .remove(paths);

    if (error) {
      this.logger.warn(
        `Nettoyage incomplet des documents ${paths.join(', ')}: ${error.message}`,
      );
    }
  }

  private fail(
    operation: string,
    technicalMessage: string,
    publicMessage: string,
  ): never {
    this.logger.error(`${operation}: ${technicalMessage}`);
    throw new InternalServerErrorException(publicMessage);
  }
}
