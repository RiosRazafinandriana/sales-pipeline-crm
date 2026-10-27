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
  SetAdminUserStatusDto,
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
