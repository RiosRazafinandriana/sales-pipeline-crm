import { IsEnum } from 'class-validator';
import { LeadStatus } from '../../domain/state/lead-status.enum';

export class UpdateLeadsStatusDto {
    @IsEnum(LeadStatus)
    newStatus!: LeadStatus;
}
