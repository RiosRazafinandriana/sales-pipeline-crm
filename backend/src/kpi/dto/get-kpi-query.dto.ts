import { IsUUID } from 'class-validator';

export class GetKpiQueryDto {
  // Projet (tenant) sur lequel calculer les KPI du dashboard.
  @IsUUID()
  projectId!: string;
}
