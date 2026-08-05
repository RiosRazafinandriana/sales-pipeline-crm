import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { BCRYPT_ROUNDS } from 'src/auth/auth.constants';
import { AuthRepository } from 'src/auth/auth.repository';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import {
  ClientCommercialsRepository,
  type AssignmentRecord,
  type CommercialRecord,
} from './client-commercials.repository';
import type {
  CreateCommercialDto,
  ResetCommercialPasswordDto,
  SetCommercialStatusDto,
  UpdateCommercialDto,
} from './dto/commercial.dto';

export type CommercialProjectView = {
  id: string;
  name: string;
  status: string;
};

export type CommercialView = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  projects: CommercialProjectView[];
};

export type AssignmentDiff = {
  toAdd: string[];
  toRemove: string[];
};

/**
 * Différence entre les projets actuellement affectés et ceux demandés.
 * Fonction pure : testable sans base et sans mock Supabase.
 */
export function diffAssignments(
  current: string[],
  target: string[],
): AssignmentDiff {
  const desired = [...new Set(target)];
  const existing = new Set(current);
  const wanted = new Set(desired);

  return {
    toRemove: current.filter((projectId) => !wanted.has(projectId)),
    toAdd: desired.filter((projectId) => !existing.has(projectId)),
  };
}

// PostgREST renvoie une relation imbriquée tantôt en objet, tantôt en tableau.
function unwrap<T>(relation: T | T[] | null | undefined): T | null {
  if (!relation) {
    return null;
  }
  return Array.isArray(relation) ? (relation[0] ?? null) : relation;
}

/**
 * Gestion des commerciaux par le client propriétaire.
 *
 * Invariant d'isolation : la table `users` ne porte aucune colonne
 * `account_id`. Toute écriture sur `users` (email, mot de passe, activation,
 * suppression) doit donc être précédée de `requireOwned`, seul point de
 * contrôle du tenant. Aucune méthode publique ne touche `users` sans passer
 * par lui.
 */
@Injectable()
export class ClientCommercialsService {
  constructor(
    private readonly repository: ClientCommercialsRepository,
    private readonly authRepository: AuthRepository,
  ) {}

  async list(user: AuthenticatedUser): Promise<CommercialView[]> {
    const records = await this.repository.listByAccount(user.id);
    if (records.length === 0) {
      return [];
    }

    // Exactement deux requêtes, jamais une par commercial.
    const assignments = await this.repository.listAssignments(
      user.id,
      records.map((record) => record.id),
    );

    return records.map((record) => this.view(record, assignments));
  }

  async create(
    dto: CreateCommercialDto,
    user: AuthenticatedUser,
  ): Promise<CommercialView> {
    const existing = await this.authRepository.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Cette adresse email est déjà utilisée.');
    }

    const projectIds = [...new Set(dto.projectIds ?? [])];
    await this.requireOwnedProjects(projectIds, user);

    const roleId = await this.authRepository.getRoleIdByName('commercial');
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const created = await this.authRepository.createUser(
      dto.email,
      passwordHash,
      roleId,
    );

    // Pas de transaction cross-tables via supabase-js : en cas d'échec on
    // supprime le user, et le ON DELETE CASCADE nettoie le profil et les
    // affectations déjà écrits.
    try {
      await this.repository.insertCommercialAccount({
        id: created.id,
        first_name: dto.firstName.trim(),
        last_name: dto.lastName.trim(),
        account_id: user.id,
      });
      await this.repository.addAssignments(created.id, projectIds);
    } catch (error) {
      await this.repository.deleteUser(created.id);
      throw error;
    }

    return this.requireView(created.id, user);
  }

  async update(
    commercialId: string,
    dto: UpdateCommercialDto,
    user: AuthenticatedUser,
  ): Promise<CommercialView> {
    await this.requireOwned(commercialId, user);

    if (dto.email !== undefined) {
      await this.changeEmail(commercialId, dto.email);
    }

    const profile = this.profilePayload(dto);
    if (Object.keys(profile).length > 0) {
      await this.repository.updateCommercialAccount(
        user.id,
        commercialId,
        profile,
      );
    }

    if (dto.projectIds !== undefined) {
      await this.applyAssignments(commercialId, dto.projectIds, user);
    }

    return this.requireView(commercialId, user);
  }

  async resetPassword(
    commercialId: string,
    dto: ResetCommercialPasswordDto,
    user: AuthenticatedUser,
  ): Promise<void> {
    await this.requireOwned(commercialId, user);

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    await this.repository.updateUser(commercialId, {
      password_hash: passwordHash,
    });
    await this.authRepository.clearRefreshTokenHash(commercialId);
  }

  /**
   * `users.is_active` conditionne l'authentification, `commercial_accounts.is_active`
   * alimente les KPI : les deux doivent rester alignés. On écrit toujours la
   * ligne la plus restrictive en premier, pour qu'un échec entre les deux
   * écritures laisse le compte plus fermé que voulu, jamais plus ouvert.
   */
  async setStatus(
    commercialId: string,
    dto: SetCommercialStatusDto,
    user: AuthenticatedUser,
  ): Promise<CommercialView> {
    await this.requireOwned(commercialId, user);

    if (dto.isActive) {
      await this.repository.updateCommercialAccount(user.id, commercialId, {
        is_active: true,
      });
      await this.repository.updateUser(commercialId, { is_active: true });
    } else {
      await this.repository.updateUser(commercialId, { is_active: false });
      await this.repository.updateCommercialAccount(user.id, commercialId, {
        is_active: false,
      });
      await this.authRepository.clearRefreshTokenHash(commercialId);
    }

    return this.requireView(commercialId, user);
  }

  async remove(commercialId: string, user: AuthenticatedUser): Promise<void> {
    await this.requireOwned(commercialId, user);

    if (!(await this.repository.deleteUser(commercialId))) {
      throw new NotFoundException('Commercial introuvable.');
    }
  }

  // --- Internes ---------------------------------------------------------------

  /**
   * 404 et non 403 : un client ne doit pas pouvoir déduire, en tâtonnant sur
   * des UUID, qu'un commercial existe chez un autre tenant.
   */
  private async requireOwned(
    commercialId: string,
    user: AuthenticatedUser,
  ): Promise<CommercialRecord> {
    const record = await this.repository.findOwned(user.id, commercialId);
    if (!record) {
      throw new NotFoundException('Commercial introuvable.');
    }
    return record;
  }

  private async requireOwnedProjects(
    projectIds: string[],
    user: AuthenticatedUser,
  ): Promise<void> {
    if (projectIds.length === 0) {
      return;
    }

    const owned = await this.repository.findOwnedProjectIds(
      user.id,
      projectIds,
    );
    if (owned.length !== projectIds.length) {
      // Message volontairement vague : ne pas révéler qu'un projet existe
      // chez un autre client.
      throw new BadRequestException(
        'Un ou plusieurs projets sélectionnés sont introuvables.',
      );
    }
  }

  private async changeEmail(
    commercialId: string,
    email: string,
  ): Promise<void> {
    const existing = await this.authRepository.findByEmail(email);
    if (existing && existing.id !== commercialId) {
      throw new ConflictException('Cette adresse email est déjà utilisée.');
    }
    // Adresse inchangée : rien à écrire, et surtout pas de déconnexion.
    if (existing) {
      return;
    }

    await this.repository.updateUser(commercialId, { email });
    // Le JWT embarque l'email : sans rotation, une session ouverte continue de
    // présenter l'ancienne identité. On force la reconnexion.
    await this.authRepository.clearRefreshTokenHash(commercialId);
  }

  private async applyAssignments(
    commercialId: string,
    projectIds: string[],
    user: AuthenticatedUser,
  ): Promise<void> {
    await this.requireOwnedProjects([...new Set(projectIds)], user);

    const current = await this.repository.listAssignedProjectIds(commercialId);
    const { toAdd, toRemove } = diffAssignments(current, projectIds);

    // Retrait avant ajout : même règle « restrictif d'abord » que setStatus,
    // un échec intermédiaire laisse le commercial sous-affecté et non
    // sur-affecté. Rejouer le PATCH converge.
    await this.repository.removeAssignments(commercialId, toRemove);
    await this.repository.addAssignments(commercialId, toAdd);
  }

  /**
   * Construction champ par champ, jamais par diffusion du DTO : le
   * ValidationPipe global ne pose pas `whitelist`, un corps de requête forgé
   * pourrait donc porter `account_id` ou `is_active`.
   */
  private profilePayload(dto: UpdateCommercialDto) {
    return {
      ...(dto.firstName !== undefined && { first_name: dto.firstName.trim() }),
      ...(dto.lastName !== undefined && { last_name: dto.lastName.trim() }),
    };
  }

  private async requireView(
    commercialId: string,
    user: AuthenticatedUser,
  ): Promise<CommercialView> {
    const record = await this.requireOwned(commercialId, user);
    const assignments = await this.repository.listAssignments(user.id, [
      commercialId,
    ]);
    return this.view(record, assignments);
  }

  private view(
    record: CommercialRecord,
    assignments: AssignmentRecord[],
  ): CommercialView {
    const account = unwrap(record.users);
    const projects = assignments
      .filter((assignment) => assignment.commercial_id === record.id)
      .flatMap((assignment) => {
        const project = unwrap(assignment.projects);
        return project
          ? [
              {
                id: project.id,
                name: project.project_name,
                status: project.status,
              },
            ]
          : [];
      })
      .sort((left, right) => left.name.localeCompare(right.name, 'fr'));

    return {
      id: record.id,
      firstName: record.first_name,
      lastName: record.last_name,
      email: account?.email ?? '',
      // users.is_active fait autorité : c'est lui que lisent validateUser et
      // RolesGuard. La colonne est nullable, un NULL vaut actif.
      isActive: account?.is_active !== false,
      createdAt: record.created_at,
      projects,
    };
  }
}
