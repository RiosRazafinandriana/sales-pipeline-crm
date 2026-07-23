import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

// Création d'un compte client (branche 'client'). Route réservée à l'admin
// (@Roles('admin')) : pas d'auto-inscription publique.
export class RegisterClientDto {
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
