import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

export interface RequestContext {
  ip: string | null;
  userAgent: string | null;
}

const MAX_USER_AGENT_LENGTH = 512;

/**
 * IP et user-agent de l'appelant, pour les journaux à valeur probante.
 *
 * `req.ip` ne renvoie l'adresse réelle du client que si `trust proxy` est
 * configuré (voir `main.ts`) : derrière un reverse proxy sans ce réglage, on
 * enregistrerait l'adresse du proxy, identique pour tous les signataires, ce qui
 * viderait la preuve de sa substance.
 *
 * Le user-agent est une en-tête contrôlée par le client : on la tronque, on ne
 * lui fait pas confiance. Elle vaut comme indice concordant, pas comme identité.
 */
export const CurrentRequestContext = createParamDecorator(
  (_data: unknown, context: ExecutionContext): RequestContext => {
    const request = context.switchToHttp().getRequest<Request>();
    const userAgent = request.get('user-agent');

    return {
      ip: request.ip ?? null,
      userAgent: userAgent ? userAgent.slice(0, MAX_USER_AGENT_LENGTH) : null,
    };
  },
);
