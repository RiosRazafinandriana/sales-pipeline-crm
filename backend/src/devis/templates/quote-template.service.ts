import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { ProjectsService } from 'src/projects/projects.service';
import type { UpdateQuoteTemplateDto } from './dto/quote-template.dto';
import {
  QuoteTemplateRepository,
  type QuoteTemplateRecord,
} from './quote-template.repository';
import type { UploadedQuoteTemplateAsset } from './quote-template-asset.types';

export interface QuoteTemplateView {
  id: string;
  projectId: string;
  name: string;
  issuerName: string;
  issuerAddress: string;
  issuerEmail: string;
  issuerPhone: string;
  issuerRegistration: string;
  defaultSubject: string;
  defaultIntroduction: string;
  defaultTerms: string;
  footerText: string;
  currency: string;
  defaultTaxRate: number;
  validityDays: number;
  accentColor: string;
  defaultLineItems: {
    description: string;
    quantity: number;
    unitPriceHt: number;
  }[];
  logoUrl: string | null;
  coverImageUrl: string | null;
  updatedAt: string;
}

@Injectable()
export class QuoteTemplateService {
  constructor(
    private readonly repository: QuoteTemplateRepository,
    private readonly projectsService: ProjectsService,
  ) {}

  async findForProject(
    projectId: string,
    user: AuthenticatedUser,
  ): Promise<QuoteTemplateView | null> {
    await this.projectsService.requireAccessibleProject(user.id, projectId);
    const template = await this.repository.findByProjectId(projectId);
    return template ? this.toView(template) : null;
  }

  async requireForProject(
    projectId: string,
    user: AuthenticatedUser,
  ): Promise<QuoteTemplateView> {
    const template = await this.findForProject(projectId, user);
    if (!template) {
      throw new NotFoundException(
        'Configurez le modèle de devis de ce projet avant de créer un devis.',
      );
    }
    return template;
  }

  async saveForProject(
    projectId: string,
    dto: UpdateQuoteTemplateDto,
    user: AuthenticatedUser,
  ): Promise<QuoteTemplateView> {
    await this.projectsService.requireAccessibleProject(user.id, projectId);
    const template = await this.repository.upsert(projectId, dto, user.id);
    return this.toView(template);
  }

  async uploadAsset(projectId: string, kind: 'logo' | 'cover', file: UploadedQuoteTemplateAsset, user: AuthenticatedUser) {
    await this.projectsService.requireAccessibleProject(user.id, projectId);
    const template = await this.repository.findByProjectId(projectId);
    if (!template) throw new NotFoundException('Enregistrez le modèle avant d’ajouter ses images.');
    await this.repository.saveAsset(projectId, kind, file);
    return this.findForProject(projectId, user);
  }

  async getDocumentAssets(template: QuoteTemplateView) {
    const record = await this.repository.findByProjectId(template.projectId);
    return {
      logo: record?.logo_path ? await this.repository.downloadAsset(record.logo_path) : undefined,
      cover: record?.cover_image_path ? await this.repository.downloadAsset(record.cover_image_path) : undefined,
      logoType: record?.logo_path?.endsWith('.png') ? 'png' as const : 'jpg' as const,
      coverType: record?.cover_image_path?.endsWith('.png') ? 'png' as const : 'jpg' as const,
    };
  }

  private async toView(template: QuoteTemplateRecord): Promise<QuoteTemplateView> {
    const [logoUrl, coverImageUrl] = await Promise.all([
      template.logo_path ? this.repository.signedAssetUrl(template.logo_path) : null,
      template.cover_image_path ? this.repository.signedAssetUrl(template.cover_image_path) : null,
    ]);
    return {
      id: template.id,
      projectId: template.project_id,
      name: template.name,
      issuerName: template.issuer_name,
      issuerAddress: template.issuer_address,
      issuerEmail: template.issuer_email,
      issuerPhone: template.issuer_phone,
      issuerRegistration: template.issuer_registration ?? '',
      defaultSubject: template.default_subject,
      defaultIntroduction: template.default_introduction ?? '',
      defaultTerms: template.default_terms ?? '',
      footerText: template.footer_text ?? '',
      currency: template.currency,
      defaultTaxRate: Number(template.default_tax_rate),
      validityDays: template.validity_days,
      accentColor: template.accent_color,
      defaultLineItems: (template.default_line_items ?? []).map((item) => ({
        description: item.description,
        quantity: Number(item.quantity),
        unitPriceHt: Number(item.unitPriceHt),
      })),
      logoUrl,
      coverImageUrl,
      updatedAt: template.updated_at,
    };
  }
}
