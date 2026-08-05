import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

// bcrypt tronque silencieusement au-delà de 72 octets : un mot de passe plus
// long créerait un compte dont la fin du mot de passe ne compte pas. On le
// refuse explicitement plutôt que de laisser passer l'ambiguïté.
const PASSWORD_MAX_LENGTH = 72;
const PASSWORD_MIN_LENGTH = 8;
const NAME_MAX_LENGTH = 80;
const EMAIL_MAX_LENGTH = 160;
const PROJECTS_MAX = 100;

export class CreateCommercialDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  firstName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  lastName!: string;

  @IsEmail()
  @MaxLength(EMAIL_MAX_LENGTH)
  email!: string;

  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @MaxLength(PASSWORD_MAX_LENGTH)
  password!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(PROJECTS_MAX)
  @IsUUID('4', { each: true })
  projectIds?: string[];
}

// Ni password ni isActive ici : ce sont des routes dédiées, pour qu'un envoi
// partiel du formulaire ne puisse jamais réactiver un compte ou réinitialiser
// un mot de passe en silence.
export class UpdateCommercialDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  firstName?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  lastName?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(EMAIL_MAX_LENGTH)
  email?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(PROJECTS_MAX)
  @IsUUID('4', { each: true })
  projectIds?: string[];
}

export class ResetCommercialPasswordDto {
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @MaxLength(PASSWORD_MAX_LENGTH)
  password!: string;
}

export class SetCommercialStatusDto {
  @IsBoolean()
  isActive!: boolean;
}
