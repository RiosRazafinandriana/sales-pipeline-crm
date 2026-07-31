import { Transform } from 'class-transformer';
import { IsArray, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { Column } from '../kanban.constants';

export class GetLeadsStatusQueryDto {
  // Projet (tenant) sur lequel filtrer les leads du kanban.
  @IsUUID()
  projectId!: string;

  // Statuts interrogés, dans le vocabulaire des colonnes du kanban : la valeur
  // reçue est celle stockée en base, plus aucune traduction. `@IsEnum` reprend le
  // rôle de garde-fou de l'ancienne table de correspondance — une valeur hors
  // enum est rejetée au lieu de remonter zéro lead en silence.
  @IsOptional()
  @IsArray()
  @IsEnum(Column, { each: true })
  @Transform(({ value }) => {
    if (!value) {
      return undefined;
    }

    return Array.isArray(value) ? value : [value];
  })
  statuses?: Column[];

  // Terme de recherche (nom ou email). Normalisé : trim, et undefined si vide.
  @IsOptional()
  @IsString()
  @Transform(({ value }) => {
    if (typeof value !== 'string') {
      return undefined;
    }

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  search?: string;
}
