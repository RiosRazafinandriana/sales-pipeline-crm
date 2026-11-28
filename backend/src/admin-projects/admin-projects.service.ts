import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  isPlainRecord,
  isProjectCustomFieldConfig,
  type ProjectCustomFields,
  type ProjectCustomFieldType,
} from '../common/project-custom-fields';
import { diffAssignments } from '../common/assignment-diff';
import {
  AdminProjectsRepository,
  type AdminProjectDetailRecord,
  type AdminProjectRecord,
} from './admin-projects.repository';
import type {
  CreateAdminProjectDto,
  ListAdminProjectsQueryDto,
  SetAdminProjectCommercialsDto,
  SetAdminProjectStatusDto,
  UpdateAdminProjectDto,
} from './dto/admin-project.dto';

export type AdminProjectView = {
  id: string;
  name: string;
  slug: string;
  status: 'active' | 'archived';
  callingMode: 'fake_softphone' | 'browser_recording';
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  account: { id: string; name: string; isActive: boolean };
  commercialCount: number;
};

export type AdminProjectDetailView = AdminProjectView & {
  assignedCommercials: { id: string; name: string; isActive: boolean }[];
  customFields: AdminProjectCustomFieldView[];
};

export type AdminProjectCustomFieldView = {
  key: string;
  label: string;
  type: ProjectCustomFieldType | null;
  required: boolean;
  position: number;
  hasValues: boolean;
};

export type AdminProjectCommercialsView = {
  projectId: string;
  projectName: string;
  commercials: {
    id: string;
    name: string;
    email: string;
    isActive: boolean;
    assigned: boolean;
  }[];
};

export type ProjectArchiveImpact = {
  projectId: string;
  projectName: string;
  status: 'active' | 'archived';
  counts: {
    assignedCommercials: number;
    qualifiedLeads: number;
    quotes: number;
    appointments: number;
    pendingFollowUps: number;
  };
  warnings: string[];
};

export function normalizeProjectSlug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

function unwrap<T>(relation: T | T[] | null): T | null {
  if (!relation) return null;
  return Array.isArray(relation) ? (relation[0] ?? null) : relation;
}

@Injectable()
export class AdminProjectsService {
  constructor(private readonly repository: AdminProjectsRepository) {}

  async list(query: ListAdminProjectsQueryDto): Promise<AdminProjectView[]> {
    const [projects, accounts, assignments] = await Promise.all([
      this.repository.listProjects(),
      this.repository.listAccounts(),
      this.repository.listAssignments(),
    ]);
    const accountsById = new Map(
      accounts.map((account) => [account.id, account]),
    );
    const counts = new Map<string, number>();
    assignments.forEach((item) =>
      counts.set(item.project_id, (counts.get(item.project_id) ?? 0) + 1),
    );
    const search = query.search?.trim().toLocaleLowerCase('fr') ?? '';

    return projects.flatMap((project): AdminProjectView[] => {
      const account = accountsById.get(project.account_id);
      if (!account) return [];
      const view = this.view(project, account, counts.get(project.id) ?? 0);
      if (query.accountId && view.account.id !== query.accountId) return [];
      if (query.status && view.status !== query.status) return [];
      if (query.callingMode && view.callingMode !== query.callingMode)
        return [];
      if (
        search &&
        !`${view.name} ${view.slug} ${view.account.name}`
          .toLocaleLowerCase('fr')
          .includes(search)
      )
        return [];
      return [view];
    });
  }

  async detail(id: string): Promise<AdminProjectDetailView> {
    const project = await this.repository.findProject(id);
    if (!project) throw new NotFoundException('Projet introuvable.');
    const [account, assignments] = await Promise.all([
      this.repository.findAccount(project.account_id),
      this.repository.listAssignments([id]),
    ]);
    if (!account)
      throw new NotFoundException('Client propriétaire introuvable.');
    const commercials = await this.repository.listCommercials(
      assignments.map((item) => item.commercial_id),
    );
    const customFields = await Promise.all(
      this.customFieldsView(project).map(async (field) => ({
        ...field,
        hasValues:
          field.type === null
            ? false
            : await this.repository.hasCustomFieldValues(id, field.key),
      })),
    );
    return {
      ...this.view(project, account, assignments.length),
      customFields,
      assignedCommercials: commercials
        .map((commercial) => ({
          id: commercial.id,
          name: `${commercial.first_name} ${commercial.last_name}`.trim(),
          isActive: Boolean(commercial.is_active),
        }))
        .sort((left, right) => left.name.localeCompare(right.name, 'fr')),
    };
  }

  async commercialOptions(id: string): Promise<AdminProjectCommercialsView> {
    const project = await this.repository.findProject(id);
    if (!project) throw new NotFoundException('Projet introuvable.');
    const [commercials, assignedIds] = await Promise.all([
      this.repository.listCommercialsByAccount(project.account_id),
      this.repository.listProjectCommercialIds(id),
    ]);
    const assigned = new Set(assignedIds);

    return {
      projectId: project.id,
      projectName: project.project_name,
      commercials: commercials.map((commercial) => ({
        id: commercial.id,
        name: `${commercial.first_name} ${commercial.last_name}`.trim(),
        email: unwrap(commercial.users)?.email ?? '',
        isActive: Boolean(commercial.is_active),
        assigned: assigned.has(commercial.id),
      })),
    };
  }

  async setCommercials(
    id: string,
    dto: SetAdminProjectCommercialsDto,
  ): Promise<AdminProjectCommercialsView> {
    const project = await this.repository.findProject(id);
    if (!project) throw new NotFoundException('Projet introuvable.');
    const requestedIds = [...new Set(dto.commercialIds)];
    const allowedCommercials = await this.repository.listCommercialsByAccount(
      project.account_id,
    );
    const allowedIds = new Set(
      allowedCommercials.map((commercial) => commercial.id),
    );
    if (requestedIds.some((commercialId) => !allowedIds.has(commercialId))) {
      throw new BadRequestException(
        "Un ou plusieurs commerciaux n'appartiennent pas au client propriétaire du projet.",
      );
    }

    const currentIds = await this.repository.listProjectCommercialIds(id);
    const { toAdd, toRemove } = diffAssignments(currentIds, requestedIds);
    await this.repository.removeProjectAssignments(id, toRemove);
    await this.repository.addProjectAssignments(id, toAdd);

    return this.commercialOptions(id);
  }

  async create(dto: CreateAdminProjectDto): Promise<AdminProjectDetailView> {
    const account = await this.repository.findAccount(dto.accountId);
    if (!account || !account.is_active)
      throw new BadRequestException(
        'Le client sélectionné est introuvable ou inactif.',
      );
    const slug = normalizeProjectSlug(dto.slug);
    if (!slug) throw new BadRequestException('Le slug du projet est invalide.');
    const customFields = this.buildCustomFields(dto.customFields ?? []);
    const created = await this.repository.create({
      account_id: dto.accountId,
      project_name: dto.name.trim(),
      project_slug: slug,
      calling_mode: dto.callingMode,
      status: 'active',
      custom_fields: customFields,
    });
    return {
      ...this.view(created, account, 0),
      customFields: this.customFieldsView(created),
      assignedCommercials: [],
    };
  }

  private customFieldsView(
    project: AdminProjectDetailRecord,
  ): AdminProjectCustomFieldView[] {
    if (!isPlainRecord(project.custom_fields)) return [];

    return Object.entries(project.custom_fields)
      .map(([key, config], index): AdminProjectCustomFieldView => {
        if (isProjectCustomFieldConfig(config)) {
          return {
            key,
            label: config.label.trim(),
            type: config.type,
            required: config.required,
            position: config.position,
            hasValues: false,
          };
        }

        return {
          key,
          label: key,
          type: null,
          required: true,
          position: index,
          hasValues: false,
        };
      })
      .sort(
        (left, right) =>
          left.position - right.position || left.key.localeCompare(right.key),
      );
  }

  private buildCustomFields(
    fields: NonNullable<CreateAdminProjectDto['customFields']>,
  ): ProjectCustomFields {
    const keys = new Set<string>();
    const customFields: ProjectCustomFields = {};

    fields.forEach((field, position) => {
      if (keys.has(field.key)) {
        throw new BadRequestException(
          `La clé de champ personnalisé « ${field.key} » est utilisée plusieurs fois.`,
        );
      }
      if (field.required !== true) {
        throw new BadRequestException(
          'Les champs personnalisés doivent actuellement être obligatoires.',
        );
      }

      keys.add(field.key);
      customFields[field.key] = {
        label: field.label.trim(),
        type: field.type,
        required: true,
        position,
      };
    });

    return customFields;
  }

  async options() {
    const accounts = await this.repository.listAccounts();
    return {
      accounts: accounts
        .filter((account) => account.is_active)
        .map((account) => ({ id: account.id, name: account.account_name })),
    };
  }

  async update(
    id: string,
    dto: UpdateAdminProjectDto,
  ): Promise<AdminProjectDetailView> {
    if (
      dto.name === undefined &&
      dto.callingMode === undefined &&
      dto.customFields === undefined
    ) {
      throw new BadRequestException('Aucune modification valide fournie.');
    }
    const project = await this.repository.findProject(id);
    if (!project) throw new NotFoundException('Projet introuvable.');
    if (project.status === 'archived' && dto.callingMode !== undefined) {
      throw new BadRequestException(
        "Réactivez le projet avant de modifier son mode d'appel.",
      );
    }
    let customFields: Record<string, unknown> | undefined;
    if (dto.customFields !== undefined) {
      await this.assertCustomFieldChangesAllowed(project, dto.customFields);
      customFields = this.buildUpdatedCustomFields(project, dto.customFields);
    }
    await this.repository.update(id, {
      ...(dto.name !== undefined && { project_name: dto.name.trim() }),
      ...(dto.callingMode !== undefined && { calling_mode: dto.callingMode }),
      ...(customFields !== undefined && { custom_fields: customFields }),
      updated_at: new Date().toISOString(),
    });
    return this.detail(id);
  }

  private async assertCustomFieldChangesAllowed(
    project: AdminProjectDetailRecord,
    fields: NonNullable<UpdateAdminProjectDto['customFields']>,
  ): Promise<void> {
    if (!isPlainRecord(project.custom_fields)) return;

    const fieldsByKey = new Map(fields.map((field) => [field.key, field]));
    for (const [key, previousConfig] of Object.entries(project.custom_fields)) {
      const nextConfig = fieldsByKey.get(key);
      const previousIsTyped = isProjectCustomFieldConfig(previousConfig);

      if (!previousIsTyped) {
        if (!nextConfig || nextConfig.type !== null) {
          throw new BadRequestException(
            `Le champ hérité « ${key} » est en lecture seule et nécessite une migration.`,
          );
        }
        continue;
      }

      const isRemoved = !nextConfig;
      const changesType = Boolean(
        nextConfig && nextConfig.type !== previousConfig.type,
      );
      if (!isRemoved && !changesType) continue;

      const hasValues = await this.repository.hasCustomFieldValues(
        project.id,
        key,
      );
      if (!hasValues) continue;

      if (isRemoved) {
        throw new BadRequestException(
          `Le champ « ${previousConfig.label} » ne peut pas être supprimé ou renommé, car des leads possèdent déjà une valeur.`,
        );
      }
      throw new BadRequestException(
        `Le type du champ « ${previousConfig.label} » ne peut pas être modifié, car des leads possèdent déjà une valeur.`,
      );
    }
  }

  private buildUpdatedCustomFields(
    project: AdminProjectDetailRecord,
    fields: NonNullable<UpdateAdminProjectDto['customFields']>,
  ): Record<string, unknown> {
    const previousFields = isPlainRecord(project.custom_fields)
      ? project.custom_fields
      : {};
    const customFields: Record<string, unknown> = {};
    const keys = new Set<string>();

    fields.forEach((field, position) => {
      if (keys.has(field.key)) {
        throw new BadRequestException(
          `La clé de champ personnalisé « ${field.key} » est utilisée plusieurs fois.`,
        );
      }
      keys.add(field.key);

      if (field.type === null) {
        const previousConfig = previousFields[field.key];
        if (
          previousConfig === undefined ||
          isProjectCustomFieldConfig(previousConfig) ||
          field.label !== field.key
        ) {
          throw new BadRequestException(
            `Le champ non typé « ${field.key} » ne peut pas être ajouté ou modifié sans migration.`,
          );
        }
        customFields[field.key] = previousConfig;
        return;
      }

      customFields[field.key] = {
        label: field.label.trim(),
        type: field.type,
        required: true,
        position,
      };
    });

    return customFields;
  }

  async archiveImpact(id: string): Promise<ProjectArchiveImpact> {
    const project = await this.repository.findProject(id);
    if (!project) throw new NotFoundException('Projet introuvable.');
    const [
      assignments,
      qualifiedLeads,
      quotes,
      appointments,
      pendingFollowUps,
    ] = await Promise.all([
      this.repository.listAssignments([id]),
      this.repository.countQualifiedLeads(id),
      this.repository.countQuotes(id),
      this.repository.countAppointments(id),
      this.repository.countPendingFollowUps(id),
    ]);
    return {
      projectId: project.id,
      projectName: project.project_name,
      status: project.status,
      counts: {
        assignedCommercials: assignments.length,
        qualifiedLeads,
        quotes,
        appointments,
        pendingFollowUps,
      },
      warnings: [
        ...(pendingFollowUps > 0
          ? [
              `${pendingFollowUps} relance${pendingFollowUps > 1 ? 's sont' : ' est'} encore en attente.`,
            ]
          : []),
        ...(appointments > 0
          ? [
              `Le projet contient ${appointments} rendez-vous conservés dans l'historique.`,
            ]
          : []),
      ],
    };
  }

  async setStatus(
    id: string,
    dto: SetAdminProjectStatusDto,
  ): Promise<AdminProjectDetailView> {
    const project = await this.repository.findProject(id);
    if (!project) throw new NotFoundException('Projet introuvable.');
    if (project.status === dto.status) return this.detail(id);
    if (dto.status === 'active') {
      const account = await this.repository.findAccount(project.account_id);
      if (!account || !account.is_active) {
        throw new BadRequestException(
          'Réactivez le client propriétaire avant de réactiver ce projet.',
        );
      }
    }
    const now = new Date().toISOString();
    await this.repository.update(id, {
      status: dto.status,
      archived_at: dto.status === 'archived' ? now : null,
      updated_at: now,
    });
    return this.detail(id);
  }

  private view(
    project: AdminProjectRecord,
    account: { id: string; account_name: string; is_active: boolean | null },
    commercialCount: number,
  ): AdminProjectView {
    return {
      id: project.id,
      name: project.project_name,
      slug: project.project_slug,
      status: project.status,
      callingMode: project.calling_mode,
      createdAt: project.created_at,
      updatedAt: project.updated_at,
      archivedAt: project.archived_at,
      account: {
        id: account.id,
        name: account.account_name,
        isActive: Boolean(account.is_active),
      },
      commercialCount,
    };
  }
}
