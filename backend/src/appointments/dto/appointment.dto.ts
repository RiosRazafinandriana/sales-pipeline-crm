import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { AppointmentStatus, AppointmentType } from 'src/domain';

export class CreateAppointmentDto {
  @IsUUID()
  projectId!: string;

  @IsUUID()
  qualifiedLeadId!: string;

  @IsEnum(AppointmentType)
  appointmentType!: AppointmentType;

  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4_000)
  description?: string;

  @IsISO8601()
  startAt!: string;

  @IsISO8601()
  endAt!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  timezone!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  location?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(2_000)
  meetingUrl?: string;

  @IsOptional()
  @IsBoolean()
  syncToGoogle?: boolean;

  @IsOptional()
  @IsBoolean()
  createGoogleMeet?: boolean;
}

export class UpdateAppointmentDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;

  @IsEnum(AppointmentType)
  appointmentType!: AppointmentType;

  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4_000)
  description?: string;

  @IsISO8601()
  startAt!: string;

  @IsISO8601()
  endAt!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  timezone!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  location?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(2_000)
  meetingUrl?: string;
}

export class SetAppointmentStatusDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;

  @IsEnum(AppointmentStatus)
  status!: AppointmentStatus;

  @IsOptional()
  @IsString()
  @MaxLength(1_000)
  note?: string;
}
