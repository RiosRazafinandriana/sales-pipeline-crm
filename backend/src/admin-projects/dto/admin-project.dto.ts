import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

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
}

export class SetAdminProjectStatusDto {
  @IsIn(['active', 'archived'])
  status!: 'active' | 'archived';
}
