import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type { RequestContext } from 'src/common/http/request-context.decorator';
import {
  isPlainRecord,
  isProjectCustomFieldConfig,
  type ProjectCustomFieldType,
} from 'src/common/project-custom-fields';
import type { CreateIntegratedLeadDto } from './dto/create-integrated-lead.dto';
import { LeadCaptureRepository } from './lead-capture.repository';
import { qualificationFromScore } from './lead-qualification';

const PROJECT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_CUSTOM_FIELDS_SIZE_BYTES = 16 * 1024;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

type CustomFieldValue = string | number | boolean;

type ResolvedCustomField = {
  key: string;
  label: string;
  type: ProjectCustomFieldType | null;
  required: boolean;
};

function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return false;

  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [
    31,
    leapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  return day >= 1 && day <= daysInMonth[month - 1];
}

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
  ): Record<string, CustomFieldValue> {
    if (
      !receivedFields ||
      typeof receivedFields !== 'object' ||
      Array.isArray(receivedFields)
    ) {
      throw new BadRequestException('customFields doit être un objet JSON.');
    }

    const fields = Object.entries(configuredFields).map(([key, value]) =>
      this.resolveCustomField(key, value),
    );
    const configuredKeys = fields.map((field) => field.key).sort();
    const receivedKeys = Object.keys(receivedFields).sort();
    const missingFields = fields.filter(
      (field) => field.required && !receivedKeys.includes(field.key),
    );
    const unknownKeys = receivedKeys.filter(
      (key) => !configuredKeys.includes(key),
    );

    if (missingFields.length > 0) {
      throw new BadRequestException(
        `Champs personnalisés obligatoires manquants : ${missingFields.map((field) => this.fieldName(field)).join(', ')}`,
      );
    }
    if (unknownKeys.length > 0) {
      throw new BadRequestException(
        `Champs personnalisés inconnus : ${unknownKeys.join(', ')}`,
      );
    }

    const normalizedEntries: [string, CustomFieldValue][] = [];
    for (const field of fields) {
      if (!receivedKeys.includes(field.key)) continue;
      normalizedEntries.push([
        field.key,
        this.normalizeCustomFieldValue(field, receivedFields[field.key]),
      ]);
    }
    const normalizedFields = Object.fromEntries(normalizedEntries);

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

  private resolveCustomField(key: string, value: unknown): ResolvedCustomField {
    if (isProjectCustomFieldConfig(value)) {
      return {
        key,
        label: value.label.trim(),
        type: value.type,
        required: value.required,
      };
    }

    if (
      value === null ||
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      return { key, label: key, type: null, required: true };
    }

    if (isPlainRecord(value) || Array.isArray(value) || value === undefined) {
      throw new InternalServerErrorException(
        `La configuration du champ personnalisé « ${key} » est invalide.`,
      );
    }

    throw new InternalServerErrorException(
      `La configuration du champ personnalisé « ${key} » n'est pas prise en charge.`,
    );
  }

  private normalizeCustomFieldValue(
    field: ResolvedCustomField,
    value: unknown,
  ): CustomFieldValue {
    if (field.type === null) {
      if (typeof value === 'string' && value.trim()) return value.trim();
      if (typeof value === 'number' && Number.isFinite(value)) return value;
      if (typeof value === 'boolean') return value;
      throw new BadRequestException(
        `La valeur du champ personnalisé ${this.fieldName(field)} est invalide.`,
      );
    }

    if (field.type === 'text') {
      if (typeof value === 'string' && value.trim()) return value.trim();
      throw new BadRequestException(
        `Le champ personnalisé ${this.fieldName(field)} doit être un texte non vide.`,
      );
    }

    if (field.type === 'number') {
      if (typeof value === 'number' && Number.isFinite(value)) return value;
      throw new BadRequestException(
        `Le champ personnalisé ${this.fieldName(field)} doit être un nombre.`,
      );
    }

    if (field.type === 'boolean') {
      if (typeof value === 'boolean') return value;
      throw new BadRequestException(
        `Le champ personnalisé ${this.fieldName(field)} doit être un booléen.`,
      );
    }

    if (typeof value === 'string') {
      const normalizedValue = value.trim();
      if (isValidIsoDate(normalizedValue)) return normalizedValue;
    }
    throw new BadRequestException(
      `Le champ personnalisé ${this.fieldName(field)} doit être une date valide au format YYYY-MM-DD.`,
    );
  }

  private fieldName(field: ResolvedCustomField): string {
    return field.label === field.key
      ? `« ${field.key} »`
      : `« ${field.label} » (${field.key})`;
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
