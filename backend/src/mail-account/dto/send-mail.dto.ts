import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class SendMailDto {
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
