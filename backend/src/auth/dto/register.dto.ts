import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

// Inscription d'un compte client (miroir de l'ancien trigger handle_new_user,
// branche 'client'). Les rôles admin/commercial sont créés en interne, pas via
// cette route publique.
export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  @MinLength(1)
  account_name!: string;

  @IsOptional()
  @IsString()
  contact_name?: string;
}
