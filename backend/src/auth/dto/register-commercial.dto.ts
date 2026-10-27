import { IsEmail, IsString, IsUUID, MinLength } from 'class-validator';

// Création d'un compte commercial (branche 'commercial'). Route réservée à
// l'admin (@Roles('admin')). Aligné sur la table commercial_accounts
// (first_name / last_name).
export class RegisterCommercialDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  @MinLength(1)
  first_name!: string;

  @IsString()
  @MinLength(1)
  last_name!: string;

  @IsUUID('4')
  account_id!: string;
}
