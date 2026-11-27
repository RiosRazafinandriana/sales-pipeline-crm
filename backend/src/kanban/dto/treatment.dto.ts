import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const TREATMENT_MODES = ['manual', 'action'] as const;
export type TreatmentMode = (typeof TREATMENT_MODES)[number];

export class AcquireTreatmentDto {
  @IsIn(TREATMENT_MODES)
  mode!: TreatmentMode;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  actionId?: string;
}

export class ReleaseTreatmentQueryDto {
  @IsOptional()
  @IsIn(TREATMENT_MODES)
  mode?: TreatmentMode;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  actionId?: string;
}
