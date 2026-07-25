import { Expose } from 'class-transformer';
import { IsUUID, IsString, IsBoolean, IsDateString } from 'class-validator';

export class CommercialAccountResponseDto {
  @Expose()
  @IsUUID()
  id: string;

  @Expose()
  @IsString()
  first_name: string;

  @Expose()
  @IsString()
  last_name: string;

  @Expose()
  @IsBoolean()
  is_active: boolean;

  @Expose()
  @IsDateString()
  created_at: string;
}
