import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AdminProjectsRepository,
  type AdminProjectRecord,
} from './admin-projects.repository';
import type {
  CreateAdminProjectDto,
  ListAdminProjectsQueryDto,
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
    return {
      ...this.view(project, account, assignments.length),
      assignedCommercials: commercials
        .map((commercial) => ({
          id: commercial.id,
          name: `${commercial.first_name} ${commercial.last_name}`.trim(),
          isActive: Boolean(commercial.is_active),
        }))
        .sort((left, right) => left.name.localeCompare(right.name, 'fr')),
    };
  }

  async create(dto: CreateAdminProjectDto): Promise<AdminProjectDetailView> {
    const account = await this.repository.findAccount(dto.accountId);
    if (!account || !account.is_active)
      throw new BadRequestException(
        'Le client sélectionné est introuvable ou inactif.',
      );
    const slug = normalizeProjectSlug(dto.slug);
    if (!slug) throw new BadRequestException('Le slug du projet est invalide.');
    const created = await this.repository.create({
      account_id: dto.accountId,
      project_name: dto.name.trim(),
      project_slug: slug,
      calling_mode: dto.callingMode,
      status: 'active',
      custom_fields: {},
    });
    return {
      ...this.view(created, account, 0),
      assignedCommercials: [],
    };
  }

  async options() {
    const accounts = await this.repository.listAccounts();
    return {
      accounts: accounts
        .filter((account) => account.is_active)
        .map((account) => ({ id: account.id, name: account.account_name })),
    };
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
