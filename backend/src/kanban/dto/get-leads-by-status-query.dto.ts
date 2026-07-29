import { Transform } from 'class-transformer';
import { IsArray, IsOptional, IsString, IsUUID } from 'class-validator';
import { LeadStatus } from '../../domain/state/lead-status.enum';

// Colonnes du kanban -> statuts de lead interrogés. Typé sur `LeadStatus` pour
// que toute dérive entre les colonnes du front et le vocabulaire du domaine
// casse la compilation plutôt que de remonter silencieusement zéro lead.
const STATUS_MAP: Record<string, LeadStatus[]> = {
  a_contacter: [LeadStatus.NOUVEAU, LeadStatus.A_RECONTACTER],
  a_preparer: [LeadStatus.INTERESSE],
  a_envoyer: [LeadStatus.DEVIS_A_ENVOYER],
  a_relancer: [LeadStatus.A_RELANCER],
  a_repondu: [LeadStatus.A_REPONDU],
  en_attente_reponse: [LeadStatus.DEVIS_ENVOYE],
};

export class GetLeadsStatusQueryDto {
  // Projet (tenant) sur lequel filtrer les leads du kanban.
  @IsUUID()
  projectId!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Transform(({ value }) => {
    if (!value) {
      return undefined;
    }

    if (STATUS_MAP[value]) {
      return STATUS_MAP[value];
    }

    return Array.isArray(value) ? value : [value];
  })
  statuses?: string[];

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
