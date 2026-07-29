import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { ProjectsService } from 'src/projects/projects.service';
import type { UpdateQuoteTemplateDto } from './dto/quote-template.dto';
import {
  QuoteTemplateRepository,
  type QuoteTemplateRecord,
} from './quote-template.repository';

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

  private toView(template: QuoteTemplateRecord): QuoteTemplateView {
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
      updatedAt: template.updated_at,
    };
  }
}
