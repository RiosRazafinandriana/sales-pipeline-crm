import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Inject,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../config/supabase.providers';
import { IS_PUBLIC_KEY } from './public.decorator';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(SUPABASE_CLIENT)
    private readonly supabase: SupabaseClient,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    console.log('--- [AUTH GUARD] Début de canActivate ---');
    
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    console.log('Est-ce une route @Public() ?', isPublic);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractTokenFromHeader(request);

    console.log('Token extrait du header:', token ? 'Présent (commence par ' + token.substring(0, 10) + '...)' : 'ABSENT');

    if (!token) {
      throw new UnauthorizedException('Jeton d\'authentification manquant');
    }

    try {
      const { data: { user }, error } = await this.supabase.auth.getUser(token);

      if (error || !user) {
        console.log('Erreur Supabase Auth lors du getUser:', error);
        throw new UnauthorizedException('Jeton invalide ou expiré');
      }

      console.log('Utilisateur Supabase authentifié avec succès:', user.email);
      request['user'] = user;
      return true;
    } catch (err) {
        if (err instanceof Error) {
            console.log('Erreur critique dans AuthGuard:', err.message);
        } else {
            console.log('Erreur critique dans AuthGuard:', err);
        }

        throw new UnauthorizedException('Échec de la validation du jeton');
        }
  }

  private extractTokenFromHeader(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}