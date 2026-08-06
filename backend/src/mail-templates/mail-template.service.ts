import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { ProjectsService } from 'src/projects/projects.service';
import type { UpsertMailTemplateDto } from './dto/mail-template.dto';
import {
  mergeMailTemplateVariables,
  type MailTemplateVariableDefinition,
} from './mail-template-variable.types';
import {
  MailTemplateRepository,
  type MailTemplateRecord,
} from './mail-template.repository';

export type MailTemplateView = {
  id: string;
  projectId: string;
  kind: 'quote' | 'followup';
  name: string;
  subject: string;
  htmlContent: string;
  textContent: string | null;
  variables: MailTemplateVariableDefinition[];
  updatedAt: string;
};

@Injectable()
export class MailTemplateService {
  constructor(
    private readonly repository: MailTemplateRepository,
    private readonly projectsService: ProjectsService,
  ) {}

  async findForProject(
    projectId: string,
    kind: 'quote' | 'followup',
    user: AuthenticatedUser,
  ): Promise<MailTemplateView | null> {
    await this.projectsService.requireAccessibleProject(user.id, projectId);
    const template = await this.repository.findByProjectAndKind(projectId, kind);
    return template ? this.toView(template) : null;
  }

  async requireForProject(
    projectId: string,
    kind: 'quote' | 'followup',
    user: AuthenticatedUser,
  ): Promise<MailTemplateView> {
    const template = await this.findForProject(projectId, kind, user);
    if (!template) {
      throw new NotFoundException(
        'Créez le modèle e-mail de ce projet avant de l’utiliser.',
      );
    }
    return template;
  }

  async saveForProject(
    projectId: string,
    kind: 'quote' | 'followup',
    dto: UpsertMailTemplateDto,
    user: AuthenticatedUser,
  ): Promise<MailTemplateView> {
    await this.projectsService.requireAccessibleProject(user.id, projectId);
    const template = await this.repository.upsert(
      projectId,
      kind,
      {
        ...dto,
        variables: mergeMailTemplateVariables(
          dto.variables,
          dto.subject,
          dto.htmlContent,
        ),
      },
      user.id,
    );
    return this.toView(template);
  }

  private toView(template: MailTemplateRecord): MailTemplateView {
    return {
      id: template.id,
      projectId: template.project_id,
      kind: template.template_kind,
      name: template.name,
      subject: template.subject,
      htmlContent: template.html_content,
      textContent: template.text_content,
      variables: template.variable_definitions ?? [],
      updatedAt: template.updated_at,
    };
  }
}
