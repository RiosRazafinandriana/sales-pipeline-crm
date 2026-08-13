import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { ProjectsService } from 'src/projects/projects.service';
import type { UpdateQuoteTemplateDto } from './dto/quote-template.dto';
import type { QuoteDesignDto } from './dto/quote-design.dto';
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
  isDefault?: boolean;
  design?: QuoteDesignDto | null;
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
    templateId?: string,
  ): Promise<QuoteTemplateView> {
    await this.projectsService.requireAccessibleProject(user.id, projectId);
    const record = templateId
      ? await this.repository.findById(projectId, templateId)
      : await this.repository.findByProjectId(projectId);
    const template = record ? await this.toView(record) : null;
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
    const current = await this.repository.findByProjectId(projectId);
    const template = await this.repository.save(
      projectId,
      current?.id ?? null,
      dto,
      user.id,
      current?.is_default ?? true,
    );
    return this.toView(template);
  }

  async listForProject(
    projectId: string,
    user: AuthenticatedUser,
  ): Promise<QuoteTemplateView[]> {
    await this.projectsService.requireAccessibleProject(user.id, projectId);
    const records = await this.repository.findAllByProjectId(projectId);
    return Promise.all(records.map((record) => this.toView(record)));
  }

  async createForProject(
    projectId: string,
    dto: UpdateQuoteTemplateDto,
    user: AuthenticatedUser,
  ) {
    await this.projectsService.requireAccessibleProject(user.id, projectId);
    const existing = await this.repository.findAllByProjectId(projectId);
    const template = await this.repository.save(
      projectId,
      null,
      dto,
      user.id,
      existing.length === 0,
    );
    return this.toView(template);
  }

  async updateForProject(
    projectId: string,
    templateId: string,
    dto: UpdateQuoteTemplateDto,
    user: AuthenticatedUser,
  ) {
    await this.projectsService.requireAccessibleProject(user.id, projectId);
    const existing = await this.repository.findById(projectId, templateId);
    if (!existing) throw new NotFoundException('Modèle de devis introuvable.');
    return this.toView(
      await this.repository.save(
        projectId,
        templateId,
        dto,
        user.id,
        existing.is_default,
      ),
    );
  }

  async setDefault(
    projectId: string,
    templateId: string,
    user: AuthenticatedUser,
  ) {
    await this.projectsService.requireAccessibleProject(user.id, projectId);
    await this.repository.setDefault(projectId, templateId);
    return this.requireForProject(projectId, user, templateId);
  }

  async remove(projectId: string, templateId: string, user: AuthenticatedUser) {
    await this.projectsService.requireAccessibleProject(user.id, projectId);
    const existing = await this.repository.findById(projectId, templateId);
    if (!existing) throw new NotFoundException('Modèle de devis introuvable.');
    await this.repository.delete(projectId, templateId);
    const remaining = await this.repository.findAllByProjectId(projectId);
    if (existing.is_default && remaining[0])
      await this.repository.setDefault(projectId, remaining[0].id);
  }

  async uploadAsset(
    projectId: string,
    templateId: string,
    kind: 'logo' | 'cover',
    file: UploadedQuoteTemplateAsset,
    user: AuthenticatedUser,
  ) {
    await this.projectsService.requireAccessibleProject(user.id, projectId);
    const template = await this.repository.findById(projectId, templateId);
    if (!template)
      throw new NotFoundException(
        'Enregistrez le modèle avant d’ajouter ses images.',
      );
    await this.repository.saveAsset(projectId, templateId, kind, file);
    return this.requireForProject(projectId, user, templateId);
  }

  async getDocumentAssets(template: QuoteTemplateView) {
    const record = await this.repository.findById(
      template.projectId,
      template.id,
    );
    return {
      logo: record?.logo_path
        ? await this.repository.downloadAsset(record.logo_path)
        : undefined,
      cover: record?.cover_image_path
        ? await this.repository.downloadAsset(record.cover_image_path)
        : undefined,
      logoType: record?.logo_path?.endsWith('.png')
        ? ('png' as const)
        : ('jpg' as const),
      coverType: record?.cover_image_path?.endsWith('.png')
        ? ('png' as const)
        : ('jpg' as const),
    };
  }

  private async toView(
    template: QuoteTemplateRecord,
  ): Promise<QuoteTemplateView> {
    const [logoUrl, coverImageUrl] = await Promise.all([
      template.logo_path
        ? this.repository.signedAssetUrl(template.logo_path)
        : null,
      template.cover_image_path
        ? this.repository.signedAssetUrl(template.cover_image_path)
        : null,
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
      isDefault: template.is_default,
      design: template.design,
      updatedAt: template.updated_at,
    };
  }
}
