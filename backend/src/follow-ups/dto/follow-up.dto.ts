import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const FOLLOW_UP_STATUSES = [
  'scheduled',
  'pending_approval',
  'sending',
  'sent',
  'skipped',
  'cancelled',
] as const;

export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];

export class FollowUpStepDto {
  @IsInt()
  @Min(1)
  position!: number;

  @IsInt()
  @Min(1)
  @Max(365)
  delayDays!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  label!: string;
}

export class SaveFollowUpPolicyDto {
  @IsBoolean()
  isActive!: boolean;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  sendTime!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  timezone!: string;

  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => FollowUpStepDto)
  steps!: FollowUpStepDto[];
}

export class ListFollowUpsQueryDto {
  @IsUUID()
  projectId!: string;

  @IsOptional()
  @IsIn(FOLLOW_UP_STATUSES)
  status?: FollowUpStatus;
}

export class SendFollowUpDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  subject!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50_000)
  body!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80_000)
  htmlBody?: string;
}

export class PostponeFollowUpDto {
  @IsString()
  @IsNotEmpty()
  scheduledAt!: string;
}

export class SkipFollowUpDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}
