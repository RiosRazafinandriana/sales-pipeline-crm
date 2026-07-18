import { IsUUID } from 'class-validator';

export class GetPipelineQueryDto {
  // Projet (tenant) sur lequel calculer le pipeline des devis par statut.
  @IsUUID()
  projectId!: string;
}
