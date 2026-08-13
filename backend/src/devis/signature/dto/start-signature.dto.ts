import { IsString, MaxLength, MinLength } from 'class-validator';

export class StartSignatureDto {
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  fullName!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  role!: string;
}
