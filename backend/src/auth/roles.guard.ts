import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Inject,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../config/supabase.providers';
import {
  hasActiveAssignedProject,
  hasActiveOwnedProject,
} from './active-project-access';
import { NO_ACTIVE_PROJECT_ASSIGNMENT_MESSAGE } from './auth.constants';
import { NoActiveProjectException } from './no-active-project.exception';
import { ROLES_KEY } from './roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  private readonly logger = new Logger(RolesGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Inject(SUPABASE_CLIENT)
    private readonly supabase: SupabaseClient,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // Si aucun rôle n'est spécifié, par sécurité dans ce module, on bloque.
    if (!requiredRoles || requiredRoles.length === 0) {
      this.logger.warn(
        'Aucun rôle spécifié sur cet endpoint. Blocage par sécurité.',
      );
      return false;
    }

    const request = context.switchToHttp().getRequest();
    const user = request['user'];

    if (!user) {
      throw new ForbiddenException(
        'Accès refusé : utilisateur non authentifié',
      );
    }

    try {
      // Requête pour extraire le rôle de l'utilisateur
      const { data: utilisateur, error } = await this.supabase
        .from('users')
        .select(
          `
          is_active,
          roles (
            role_name
          )
        `,
        )
        .eq('id', user.id)
        .single();

      if (error || !utilisateur) {
        throw new ForbiddenException('Profil utilisateur introuvable');
      }

      if (!utilisateur.is_active) {
        throw new ForbiddenException('Compte utilisateur inactif');
      }

      let userRole: string | undefined;
      if (utilisateur.roles) {
        userRole = Array.isArray(utilisateur.roles)
          ? utilisateur.roles[0]?.role_name
          : (utilisateur.roles as any).role_name;
      }

      if (!userRole) {
        throw new ForbiddenException("Aucun rôle attribué à l'utilisateur");
      }

      const hasRole = requiredRoles.includes(userRole);

      if (!hasRole) {
        throw new ForbiddenException(
          `Accès interdit pour le rôle '${userRole}'`,
        );
      }

      if (userRole === 'client') {
        if (!(await hasActiveOwnedProject(this.supabase, user.id))) {
          throw new NoActiveProjectException();
        }
      } else if (userRole === 'commercial') {
        if (!(await hasActiveAssignedProject(this.supabase, user.id))) {
          throw new NoActiveProjectException(
            NO_ACTIVE_PROJECT_ASSIGNMENT_MESSAGE,
          );
        }
      }

      user.role = userRole;
      return true;
    } catch (err) {
      if (err instanceof ForbiddenException) {
        throw err;
      }

      const message = err instanceof Error ? err.message : String(err);
      this.logger.error('Erreur lors du contrôle des accès', message);
      throw new ForbiddenException('Erreur lors du contrôle des accès');
    }
  }
}
