import { Expose, Type } from 'class-transformer';
import { IsUUID, IsString, IsOptional, IsDateString } from 'class-validator';
import { CommercialAccountResponseDto } from './commercial-account-response.dto';

export class CommentResponseDto {
  @Expose()
  @IsUUID()
  id: string;

  @Expose()
  @IsUUID()
  qualified_lead_id: string;

  @Expose()
  @IsUUID()
  @IsOptional()
  commercial_id?: string;

  @Expose()
  @IsString()
  type: string; // "commentaire"

  @Expose()
  @IsString()
  auteur_type: string;

  @Expose()
  @IsString()
  @IsOptional()
  contenu?: string;

  @Expose()
  @IsDateString()
  created_at: string;

  @Expose()
  @Type(() => CommercialAccountResponseDto)
  @IsOptional()
  commercial_accounts?: CommercialAccountResponseDto;
}
