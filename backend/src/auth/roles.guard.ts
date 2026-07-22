import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Inject,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../config/supabase.providers';
import { ROLES_KEY } from './roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(SUPABASE_CLIENT)
    private readonly supabase: SupabaseClient,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    console.log('--- [ROLES GUARD] Début de la vérification du rôle ---');

    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    console.log('Rôles requis par la route/classe:', requiredRoles);

    // Si aucun rôle n'est spécifié, par sécurité dans ce module, on bloque.
    if (!requiredRoles || requiredRoles.length === 0) {
      console.log('⚠️ Aucun rôle spécifié sur cet endpoint. Blocage par sécurité.');
      return false;
    }

    const request = context.switchToHttp().getRequest();
    const user = request['user'];

    if (!user) {
      console.log('❌ Aucun utilisateur trouvé dans req.user. L’AuthGuard a-t-il échoué ?');
      throw new ForbiddenException('Accès refusé : utilisateur non authentifié');
    }

    try {
      // Requête pour extraire le rôle de l'utilisateur
      const { data: utilisateur, error } = await this.supabase
        .from('users')
        .select(`
          is_active,
          roles (
            role_name
          )
        `)
        .eq('id', user.id)
        .single();

      console.log('Réponse de la table utilisateurs pour le rôle:', JSON.stringify(utilisateur, null, 2));

      if (error || !utilisateur) {
        console.log('❌ Impossible de trouver l’utilisateur dans la table public.utilisateurs:', error);
        throw new ForbiddenException('Profil utilisateur introuvable');
      }

      if (!utilisateur.is_active) {
        console.log(`❌ L’utilisateur ${user.email} est marqué comme INACTIF.`);
        throw new ForbiddenException('Compte utilisateur inactif');
      }

      let userRole: string | undefined;
      if (utilisateur.roles) {
        userRole = Array.isArray(utilisateur.roles) 
          ? utilisateur.roles[0]?.role_name 
          : (utilisateur.roles as any).role_name;
      }

      console.log(`Rôle de l'utilisateur connecté: '${userRole}'`);

      if (!userRole) {
        throw new ForbiddenException("Aucun rôle attribué à l'utilisateur");
        }

      const hasRole = requiredRoles.includes(userRole);
      console.log(`L'utilisateur a-t-il le rôle requis ?`, hasRole);

      if (!hasRole) {
        throw new ForbiddenException(`Accès interdit pour le rôle '${userRole}'`);
      }

      user.role = userRole;
      console.log('✅ [ROLES GUARD] Rôle validé, accès autorisé.');
      return true;
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);

        console.log('Erreur détectée dans RolesGuard:', message);

        if (err instanceof ForbiddenException) {
            throw err;
        }

        throw new ForbiddenException('Erreur lors du contrôle des accès');
        }
  }
}
