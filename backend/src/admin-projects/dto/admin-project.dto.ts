import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  Equals,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import {
  PROJECT_CUSTOM_FIELD_TYPES,
  type ProjectCustomFieldType,
} from '../../common/project-custom-fields';

export class CreateAdminProjectCustomFieldDto {
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{0,49}$/)
  key!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  label!: string;

  @IsIn(PROJECT_CUSTOM_FIELD_TYPES)
  type!: ProjectCustomFieldType;

  @Equals(true, {
    message:
      "Les champs personnalisés doivent rester obligatoires tant que l'ingestion ne gère pas les champs facultatifs.",
  })
  required!: true;
}

export class UpdateAdminProjectCustomFieldDto {
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{0,49}$/)
  key!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  label!: string;

  @IsIn([...PROJECT_CUSTOM_FIELD_TYPES, null])
  type!: ProjectCustomFieldType | null;

  @Equals(true, {
    message: 'Les champs personnalisés doivent actuellement être obligatoires.',
  })
  required!: true;
}

export class ListAdminProjectsQueryDto {
  @IsOptional() @IsString() @MaxLength(160) search?: string;
  @IsOptional() @IsUUID('4') accountId?: string;
  @IsOptional() @IsIn(['active', 'archived']) status?: 'active' | 'archived';
  @IsOptional()
  @IsIn(['fake_softphone', 'browser_recording'])
  callingMode?: 'fake_softphone' | 'browser_recording';
}

export class CreateAdminProjectDto {
  @IsUUID('4')
  accountId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  slug!: string;

  @IsIn(['fake_softphone', 'browser_recording'])
  callingMode!: 'fake_softphone' | 'browser_recording';

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique((field: CreateAdminProjectCustomFieldDto) => field.key)
  @ValidateNested({ each: true })
  @Type(() => CreateAdminProjectCustomFieldDto)
  customFields?: CreateAdminProjectCustomFieldDto[];
}

export class UpdateAdminProjectDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsIn(['fake_softphone', 'browser_recording'])
  callingMode?: 'fake_softphone' | 'browser_recording';

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique((field: UpdateAdminProjectCustomFieldDto) => field.key)
  @ValidateNested({ each: true })
  @Type(() => UpdateAdminProjectCustomFieldDto)
  customFields?: UpdateAdminProjectCustomFieldDto[];
}

export class SetAdminProjectStatusDto {
  @IsIn(['active', 'archived'])
  status!: 'active' | 'archived';
}

export class SetAdminProjectCommercialsDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  commercialIds!: string[];
}
