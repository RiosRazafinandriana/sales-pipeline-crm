import { IsEmail, IsString, MinLength } from 'class-validator';

// Inscription d'un compte commercial (branche 'commercial'). Public pour
// l'instant ; à reverrouiller (@Roles('admin')) avant la prod. Aligné sur la
// table commercial_accounts (first_name / last_name).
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
}
