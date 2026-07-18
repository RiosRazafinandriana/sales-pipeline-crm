import { IsOptional, IsString, IsNumber, IsUUID, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class GetDashboardQueryDto {
  // Projet (tenant) sur lequel filtrer les leads qualifiés.
  @IsUUID()
  projectId!: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(50)
  limit?: number = 10;

  // recherche simultanée par nom OU email
  @IsOptional()
  @IsString()
  search?: string;
}
