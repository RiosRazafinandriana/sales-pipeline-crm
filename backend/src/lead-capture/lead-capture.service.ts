import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { RequestContext } from 'src/common/http/request-context.decorator';
import type { CreateIntegratedLeadDto } from './dto/create-integrated-lead.dto';
import { LeadCaptureRepository } from './lead-capture.repository';
import { qualificationFromScore } from './lead-qualification';

const PROJECT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_CUSTOM_FIELDS_SIZE_BYTES = 16 * 1024;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 60;

export type LeadCaptureResult = {
  accepted: true;
  leadId: string;
};

@Injectable()
export class LeadCaptureService {
  private readonly attemptsByIp = new Map<string, number[]>();

  constructor(private readonly repository: LeadCaptureRepository) {}

  async capture(
    projectSlug: string,
    dto: CreateIntegratedLeadDto,
    context: RequestContext,
  ): Promise<LeadCaptureResult> {
    this.assertRateLimit(context.ip);

    const slug = projectSlug.trim().toLowerCase();
    if (!PROJECT_SLUG_PATTERN.test(slug) || slug.length > 80) {
      throw new NotFoundException('Projet indisponible.');
    }

    const project = await this.repository.findActiveProjectBySlug(slug);
    if (!project) {
      throw new NotFoundException('Projet indisponible.');
    }

    const customFields = this.validateCustomFields(
      project.customFields,
      dto.customFields,
    );
    const leadId = await this.repository.create({
      projectId: project.id,
      source: dto.source.trim(),
      fullName: dto.fullName.trim(),
      phone: dto.phone.trim(),
      email: dto.email.trim().toLowerCase(),
      scoring: dto.score,
      qualificationLead: qualificationFromScore(dto.score),
      customFields,
    });

    return { accepted: true, leadId };
  }

  private validateCustomFields(
    configuredFields: Record<string, unknown>,
    receivedFields: Record<string, unknown>,
  ): Record<string, string | number | boolean> {
    if (
      !receivedFields ||
      typeof receivedFields !== 'object' ||
      Array.isArray(receivedFields)
    ) {
      throw new BadRequestException('customFields doit être un objet JSON.');
    }

    const configuredKeys = Object.keys(configuredFields).sort();
    const receivedKeys = Object.keys(receivedFields).sort();
    const missingKeys = configuredKeys.filter(
      (key) => !receivedKeys.includes(key),
    );
    const unknownKeys = receivedKeys.filter(
      (key) => !configuredKeys.includes(key),
    );

    if (missingKeys.length > 0) {
      throw new BadRequestException(
        `Champs personnalisés manquants : ${missingKeys.join(', ')}`,
      );
    }
    if (unknownKeys.length > 0) {
      throw new BadRequestException(
        `Champs personnalisés inconnus : ${unknownKeys.join(', ')}`,
      );
    }

    const normalizedFields: Record<string, string | number | boolean> = {};
    for (const key of configuredKeys) {
      const value = receivedFields[key];
      if (typeof value === 'string') {
        const normalizedValue = value.trim();
        if (!normalizedValue) {
          throw new BadRequestException(
            `Le champ personnalisé ${key} est obligatoire.`,
          );
        }
        normalizedFields[key] = normalizedValue;
        continue;
      }

      if (typeof value === 'number' && Number.isFinite(value)) {
        normalizedFields[key] = value;
        continue;
      }

      if (typeof value === 'boolean') {
        normalizedFields[key] = value;
        continue;
      }

      throw new BadRequestException(
        `La valeur du champ personnalisé ${key} est invalide.`,
      );
    }

    if (
      Buffer.byteLength(JSON.stringify(normalizedFields), 'utf8') >
      MAX_CUSTOM_FIELDS_SIZE_BYTES
    ) {
      throw new BadRequestException(
        'Les champs personnalisés dépassent la taille autorisée.',
      );
    }

    return normalizedFields;
  }

  private assertRateLimit(ip: string | null): void {
    const key = ip ?? 'unknown';
    const now = Date.now();
    const attempts = (this.attemptsByIp.get(key) ?? []).filter(
      (attempt) => now - attempt < RATE_LIMIT_WINDOW_MS,
    );

    if (attempts.length >= RATE_LIMIT_MAX_REQUESTS) {
      throw new HttpException(
        'Trop de demandes. Veuillez réessayer dans quelques instants.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    attempts.push(now);
    this.attemptsByIp.set(key, attempts);
  }
}
