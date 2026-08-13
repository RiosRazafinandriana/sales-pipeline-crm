import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import type { MailAccountUsage } from '../mail.repository';

export class SendMailDto {
  @IsOptional()
  @IsIn(['general', 'quotes', 'follow_ups'])
  usage?: Exclude<MailAccountUsage, 'calendar'>;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsEmail()
  @MaxLength(320)
  to!: string;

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

  @IsOptional()
  @IsUUID()
  qualifiedLeadId?: string;
}
