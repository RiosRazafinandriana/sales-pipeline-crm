import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import {
  MAIL_TEMPLATE_VARIABLE_TYPES,
  type MailTemplateVariableType,
} from '../mail-template-variable.types';

export class MailTemplateVariableDto {
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{1,49}$/)
  key!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  label!: string;

  @IsIn(MAIL_TEMPLATE_VARIABLE_TYPES)
  type!: MailTemplateVariableType;

  @IsBoolean()
  required!: boolean;

  @IsString()
  @MaxLength(2_000)
  defaultValue!: string;
}

export class UpsertMailTemplateDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(140)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  subject!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80_000)
  htmlContent!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120_000)
  textContent?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique((variable: MailTemplateVariableDto) => variable.key)
  @ValidateNested({ each: true })
  @Type(() => MailTemplateVariableDto)
  variables?: MailTemplateVariableDto[];
}

export class MailTemplateKindParamDto {
  @IsString()
  @IsIn(['quote', 'followup'])
  kind!: 'quote' | 'followup';
}
