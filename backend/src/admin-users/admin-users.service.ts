import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { BCRYPT_ROUNDS } from '../auth/auth.constants';
import { AuthRepository } from '../auth/auth.repository';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface';
import {
  AdminUsersRepository,
  type AdminUserRecord,
} from './admin-users.repository';
import type {
  CreateAdminClientDto,
  CreateAdminCommercialDto,
  ListAdminUsersQueryDto,
  ResetAdminUserPasswordDto,
  SetAdminUserProjectsDto,
  SetAdminUserStatusDto,
  UpdateAdminUserDto,
} from './dto/admin-user.dto';

export type AdminUserView = {
  id: string;
  email: string;
  role: 'client' | 'commercial';
  displayName: string;
  isActive: boolean;
  createdAt: string;
  account: { id: string; name: string } | null;
};

export type AdminUserDetailView = AdminUserView & {
  contactName?: string;
  firstName?: string;
  lastName?: string;
  availableProjects: { id: string; name: string; status: string }[];
  projectIds: string[];
};

function roleOf(record: AdminUserRecord): string | null {
  const relation = record.roles;
  return Array.isArray(relation)
    ? (relation[0]?.role_name ?? null)
    : (relation?.role_name ?? null);
}

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly repository: AdminUsersRepository,
    private readonly authRepository: AuthRepository,
  ) {}

  async list(query: ListAdminUsersQueryDto): Promise<AdminUserView[]> {
    const [users, clients, commercials] = await Promise.all([
      this.repository.listUsers(),
      this.repository.listClients(),
      this.repository.listCommercials(),
    ]);
    const clientById = new Map(clients.map((client) => [client.id, client]));
    const commercialById = new Map(
      commercials.map((commercial) => [commercial.id, commercial]),
    );
    const search = query.search?.trim().toLocaleLowerCase('fr') ?? '';

    return users.flatMap((user): AdminUserView[] => {
      const role = roleOf(user);
      if (role !== 'client' && role !== 'commercial') return [];
      const client = role === 'client' ? clientById.get(user.id) : undefined;
      const commercial =
        role === 'commercial' ? commercialById.get(user.id) : undefined;
      if (
        (role === 'client' && !client) ||
        (role === 'commercial' && !commercial)
      )
        return [];
      const owner = commercial?.account_id
        ? clientById.get(commercial.account_id)
        : undefined;
      const displayName =
        client?.account_name ??
        `${commercial?.first_name ?? ''} ${commercial?.last_name ?? ''}`.trim();
      const view: AdminUserView = {
        id: user.id,
        email: user.email,
        role,
        displayName,
        isActive: Boolean(user.is_active),
        createdAt: user.created_at,
        account:
          role === 'client'
            ? { id: user.id, name: client!.account_name }
            : owner
              ? { id: owner.id, name: owner.account_name }
              : null,
      };
      if (query.role && view.role !== query.role) return [];
      if (query.status && view.isActive !== (query.status === 'active'))
        return [];
      if (
        search &&
        !`${view.displayName} ${view.email} ${view.account?.name ?? ''}`
          .toLocaleLowerCase('fr')
          .includes(search)
      )
        return [];
      return [view];
    });
  }

  async createClient(dto: CreateAdminClientDto): Promise<AdminUserView> {
    await this.ensureEmailAvailable(dto.email);
    const roleId = await this.authRepository.getRoleIdByName('client');
    const hash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.authRepository.createUser(
      dto.email.trim(),
      hash,
      roleId,
    );
    try {
      await this.authRepository.createClientAccount(
        user.id,
        dto.accountName.trim(),
        dto.contactName.trim(),
        dto.email.trim(),
      );
    } catch (error) {
      await this.authRepository.deleteUser(user.id);
      throw error;
    }
    return (await this.list({})).find((item) => item.id === user.id)!;
  }

  async createCommercial(
    dto: CreateAdminCommercialDto,
  ): Promise<AdminUserView> {
    await this.ensureEmailAvailable(dto.email);
    const account = await this.repository.findClient(dto.accountId);
    if (!account || !account.is_active)
      throw new BadRequestException(
        'Le client sélectionné est introuvable ou inactif.',
      );
    const roleId = await this.authRepository.getRoleIdByName('commercial');
    const hash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.authRepository.createUser(
      dto.email.trim(),
      hash,
      roleId,
    );
    try {
      await this.authRepository.createCommercialAccount(
        user.id,
        dto.firstName.trim(),
        dto.lastName.trim(),
        dto.accountId,
      );
    } catch (error) {
      await this.authRepository.deleteUser(user.id);
      throw error;
    }
    return (await this.list({})).find((item) => item.id === user.id)!;
  }

  async detail(id: string): Promise<AdminUserDetailView> {
    const user = (await this.list({})).find((item) => item.id === id);
    if (!user) throw new NotFoundException('Utilisateur introuvable.');
    const [clients, commercials] = await Promise.all([
      this.repository.listClients(),
      this.repository.listCommercials(),
    ]);
    if (user.role === 'client') {
      const profile = clients.find((item) => item.id === id)!;
      return {
        ...user,
        contactName: profile.contact_name ?? '',
        availableProjects: [],
        projectIds: [],
      };
    }
    const profile = commercials.find((item) => item.id === id)!;
    const [projects, projectIds] = profile.account_id
      ? await Promise.all([
          this.repository.listProjectsByAccount(profile.account_id),
          this.repository.listAssignedProjectIds(id),
        ])
      : [[], []];
    return {
      ...user,
      firstName: profile.first_name,
      lastName: profile.last_name,
      availableProjects: projects.map((project) => ({
        id: project.id,
        name: project.project_name,
        status: project.status,
      })),
      projectIds,
    };
  }

  async update(
    id: string,
    dto: UpdateAdminUserDto,
  ): Promise<AdminUserDetailView> {
    const current = await this.detail(id);
    if (
      current.role === 'client' &&
      (dto.firstName !== undefined ||
        dto.lastName !== undefined ||
        dto.accountId !== undefined)
    ) {
      throw new BadRequestException(
        'Ces propriétés ne sont pas valides pour un compte client.',
      );
    }
    if (
      current.role === 'commercial' &&
      (dto.accountName !== undefined || dto.contactName !== undefined)
    ) {
      throw new BadRequestException(
        'Ces propriétés ne sont pas valides pour un compte commercial.',
      );
    }
    if (dto.email !== undefined && dto.email.trim() !== current.email) {
      await this.ensureEmailAvailable(dto.email);
      const nextEmail = dto.email.trim();
      await this.repository.updateUser(id, {
        email: nextEmail,
        hashed_refresh_token: null,
      });
      try {
        if (current.role === 'client') {
          await this.repository.updateClient(id, { contact_email: nextEmail });
        }
      } catch (error) {
        await this.repository.updateUser(id, {
          email: current.email,
          hashed_refresh_token: null,
        });
        throw error;
      }
    }
    if (current.role === 'client') {
      const input = {
        ...(dto.accountName !== undefined && {
          account_name: dto.accountName.trim(),
        }),
        ...(dto.contactName !== undefined && {
          contact_name: dto.contactName.trim(),
        }),
      };
      if (Object.keys(input).length)
        await this.repository.updateClient(id, input);
    } else {
      if (
        dto.accountId !== undefined &&
        dto.accountId !== current.account?.id
      ) {
        const account = await this.repository.findClient(dto.accountId);
        if (!account || !account.is_active)
          throw new BadRequestException(
            'Le client sélectionné est introuvable ou inactif.',
          );
        await this.repository.replaceAssignments(id, []);
      }
      const input = {
        ...(dto.firstName !== undefined && {
          first_name: dto.firstName.trim(),
        }),
        ...(dto.lastName !== undefined && { last_name: dto.lastName.trim() }),
        ...(dto.accountId !== undefined && { account_id: dto.accountId }),
      };
      if (Object.keys(input).length)
        await this.repository.updateCommercial(id, input);
    }
    return this.detail(id);
  }

  async setProjects(
    id: string,
    dto: SetAdminUserProjectsDto,
  ): Promise<AdminUserDetailView> {
    const current = await this.detail(id);
    if (current.role !== 'commercial' || !current.account) {
      throw new BadRequestException(
        'Les affectations sont réservées aux commerciaux rattachés à un client.',
      );
    }
    const uniqueIds = [...new Set(dto.projectIds)];
    const allowed = await this.repository.listProjectsByAccount(
      current.account.id,
    );
    const allowedIds = new Set(allowed.map((project) => project.id));
    if (uniqueIds.some((projectId) => !allowedIds.has(projectId))) {
      throw new BadRequestException(
        "Un ou plusieurs projets n'appartiennent pas au client du commercial.",
      );
    }
    await this.repository.replaceAssignments(id, uniqueIds);
    return this.detail(id);
  }

  async resetPassword(
    id: string,
    dto: ResetAdminUserPasswordDto,
  ): Promise<void> {
    await this.detail(id);
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    await this.repository.updateUser(id, {
      password_hash: passwordHash,
      hashed_refresh_token: null,
    });
  }

  async setStatus(
    id: string,
    dto: SetAdminUserStatusDto,
    actor: AuthenticatedUser,
  ): Promise<AdminUserView> {
    if (id === actor.id)
      throw new BadRequestException(
        'Vous ne pouvez pas modifier le statut de votre propre compte.',
      );
    const current = (await this.list({})).find((item) => item.id === id);
    if (!current) throw new NotFoundException('Utilisateur introuvable.');

    // À l'activation, le profil est ouvert avant le compte de connexion. À la
    // désactivation, le compte de connexion est fermé en premier.
    const table =
      current.role === 'client' ? 'client_accounts' : 'commercial_accounts';
    if (dto.isActive) {
      await this.repository.updateProfileStatus(table, id, true);
      await this.repository.updateUserStatus(id, true);
    } else {
      await this.repository.updateUserStatus(id, false);
      await this.repository.updateProfileStatus(table, id, false);
    }
    return (await this.list({})).find((item) => item.id === id)!;
  }

  private async ensureEmailAvailable(email: string): Promise<void> {
    if (await this.authRepository.findByEmail(email.trim())) {
      throw new ConflictException('Cette adresse email est déjà utilisée.');
    }
  }
}
