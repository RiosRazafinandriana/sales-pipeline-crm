import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';

const API_KEY_PATTERN = /^[a-f0-9]{64}$/i;

@Injectable()
export class LeadIngestionApiKeyGuard implements CanActivate {
  private readonly expectedKey: Buffer;

  constructor() {
    const configuredKey = process.env.LEAD_INGESTION_API_KEY?.trim();
    if (!configuredKey || !API_KEY_PATTERN.test(configuredKey)) {
      throw new Error(
        'LEAD_INGESTION_API_KEY doit contenir exactement 32 octets encodés en hexadécimal.',
      );
    }

    this.expectedKey = Buffer.from(configuredKey, 'hex');
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const providedKey = request.get('x-api-key')?.trim();

    if (!providedKey || !API_KEY_PATTERN.test(providedKey)) {
      throw new UnauthorizedException("Clé d'intégration invalide");
    }

    const providedKeyBuffer = Buffer.from(providedKey, 'hex');
    if (
      providedKeyBuffer.length !== this.expectedKey.length ||
      !timingSafeEqual(providedKeyBuffer, this.expectedKey)
    ) {
      throw new UnauthorizedException("Clé d'intégration invalide");
    }

    return true;
  }
}
