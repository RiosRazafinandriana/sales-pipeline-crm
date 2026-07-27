import { IsEnum, IsISO8601, IsOptional } from 'class-validator';
import { LeadStatus } from '../../domain/state/lead-status.enum';

export class UpdateLeadsStatusDto {
  @IsEnum(LeadStatus)
  newStatus!: LeadStatus;

  @IsOptional()
  @IsISO8601()
  recontactDate?: string;
}
