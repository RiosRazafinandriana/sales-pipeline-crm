import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';
import type { QuoteLineItemDto } from '../shared/dto/quote-line-item.dto';
import type { UpdateQuoteTemplateDto } from './dto/quote-template.dto';
import type { QuoteDesignDto } from './dto/quote-design.dto';
import type { UploadedQuoteTemplateAsset } from './quote-template-asset.types';

export interface QuoteTemplateRecord {
  id: string;
  project_id: string;
  name: string;
  issuer_name: string;
  issuer_address: string;
  issuer_email: string;
  issuer_phone: string;
  issuer_registration: string | null;
  default_subject: string;
  default_introduction: string | null;
  default_terms: string | null;
  footer_text: string | null;
  currency: string;
  default_tax_rate: number | string;
  validity_days: number;
  accent_color: string;
  default_line_items: QuoteLineItemDto[];
  logo_path: string | null;
  cover_image_path: string | null;
  is_default: boolean;
  design: QuoteDesignDto | null;
  updated_at: string;
}

type QueryResult<T> = {
  data: T;
  error: PostgrestError | null;
};

@Injectable()
export class QuoteTemplateRepository {
  private readonly logger = new Logger(QuoteTemplateRepository.name);

  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async findByProjectId(
    projectId: string,
  ): Promise<QuoteTemplateRecord | null> {
    const rawResult: unknown = await this.supabase
      .from('quote_templates')
      .select('*')
      .eq('project_id', projectId)
      .order('is_default', { ascending: false })
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    const { data, error } =
      rawResult as QueryResult<QuoteTemplateRecord | null>;

    if (error) {
      this.fail(
        'findByProjectId',
        error.message,
        'Impossible de charger le modèle de devis.',
      );
    }

    return data;
  }

  async findAllByProjectId(projectId: string): Promise<QuoteTemplateRecord[]> {
    const rawResult: unknown = await this.supabase
      .from('quote_templates')
      .select('*')
      .eq('project_id', projectId)
      .order('is_default', { ascending: false })
      .order('updated_at', { ascending: false });
    const { data, error } = rawResult as QueryResult<QuoteTemplateRecord[]>;
    if (error)
      this.fail(
        'findAllByProjectId',
        error.message,
        'Impossible de charger les modèles de devis.',
      );
    return data ?? [];
  }

  async findById(
    projectId: string,
    templateId: string,
  ): Promise<QuoteTemplateRecord | null> {
    const rawResult: unknown = await this.supabase
      .from('quote_templates')
      .select('*')
      .eq('project_id', projectId)
      .eq('id', templateId)
      .maybeSingle();
    const { data, error } =
      rawResult as QueryResult<QuoteTemplateRecord | null>;
    if (error)
      this.fail(
        'findById',
        error.message,
        'Impossible de charger le modèle de devis.',
      );
    return data;
  }

  async save(
    projectId: string,
    templateId: string | null,
    dto: UpdateQuoteTemplateDto,
    userId: string,
    isDefault = false,
  ): Promise<QuoteTemplateRecord> {
    const values = {
      project_id: projectId,
      name: dto.name.trim(),
      issuer_name: dto.issuerName.trim(),
      issuer_address: dto.issuerAddress.trim(),
      issuer_email: dto.issuerEmail.trim().toLowerCase(),
      issuer_phone: dto.issuerPhone.trim(),
      issuer_registration: dto.issuerRegistration?.trim() || null,
      default_subject: dto.defaultSubject.trim(),
      default_introduction: dto.defaultIntroduction?.trim() || null,
      default_terms: dto.defaultTerms?.trim() || null,
      footer_text: dto.footerText?.trim() || null,
      currency: dto.currency.toUpperCase(),
      default_tax_rate: dto.defaultTaxRate,
      validity_days: dto.validityDays,
      accent_color: dto.accentColor.toUpperCase(),
      default_line_items: dto.defaultLineItems.map((item) => ({
        description: item.description.trim(),
        quantity: item.quantity,
        unitPriceHt: item.unitPriceHt,
      })),
      design: dto.design ?? null,
      is_default: isDefault,
      updated_by: userId,
      updated_at: new Date().toISOString(),
    };
    const query = templateId
      ? this.supabase
          .from('quote_templates')
          .update(values)
          .eq('id', templateId)
          .eq('project_id', projectId)
      : this.supabase.from('quote_templates').insert(values);
    const rawResult: unknown = await query.select('*').single();
    const { data, error } = rawResult as QueryResult<QuoteTemplateRecord>;

    if (error) {
      this.fail(
        'save',
        error.message,
        'Impossible de sauvegarder le modèle de devis.',
      );
    }

    return data;
  }

  async setDefault(projectId: string, templateId: string): Promise<void> {
    const { error } = await this.supabase.rpc('quote_template_set_default', {
      p_project_id: projectId,
      p_template_id: templateId,
    });
    if (error)
      this.fail(
        'setDefault',
        error.message,
        'Impossible de définir le modèle par défaut.',
      );
  }

  async delete(projectId: string, templateId: string): Promise<void> {
    const { error } = await this.supabase
      .from('quote_templates')
      .delete()
      .eq('project_id', projectId)
      .eq('id', templateId);
    if (error)
      this.fail('delete', error.message, 'Impossible de supprimer le modèle.');
  }

  async saveAsset(
    projectId: string,
    templateId: string,
    kind: 'logo' | 'cover',
    file: UploadedQuoteTemplateAsset,
  ): Promise<string> {
    const extension = file.mimetype === 'image/png' ? 'png' : 'jpg';
    const path = `${projectId}/${templateId}/${kind}.${extension}`;
    const { error } = await this.supabase.storage
      .from('quote-template-assets')
      .upload(path, file.buffer, { contentType: file.mimetype, upsert: true });
    if (error)
      this.fail(
        'saveAsset',
        error.message,
        "Impossible d'enregistrer l'image.",
      );
    const column = kind === 'logo' ? 'logo_path' : 'cover_image_path';
    const { error: updateError } = await this.supabase
      .from('quote_templates')
      .update({ [column]: path, updated_at: new Date().toISOString() })
      .eq('project_id', projectId)
      .eq('id', templateId);
    if (updateError)
      this.fail(
        'saveAssetPath',
        updateError.message,
        "Impossible d'associer l'image au modèle.",
      );
    return path;
  }

  async downloadAsset(path: string): Promise<Buffer> {
    const { data, error } = await this.supabase.storage
      .from('quote-template-assets')
      .download(path);
    if (error)
      this.fail(
        'downloadAsset',
        error.message,
        "Impossible de charger l'image du modèle.",
      );
    return Buffer.from(await data.arrayBuffer());
  }

  async signedAssetUrl(path: string): Promise<string | null> {
    const { data, error } = await this.supabase.storage
      .from('quote-template-assets')
      .createSignedUrl(path, 3600);
    return error ? null : data.signedUrl;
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
