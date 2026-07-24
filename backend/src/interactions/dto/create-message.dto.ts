import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { BaseInteractionDto } from './base-interaction.dto';
import { Canal, StatutCommunication } from '../interactions.constants';

// type = 'message' : message sortant (gmail, whatsapp, sms). Canal et contenu requis,
// statut de communication optionnel (ex: 'envoyé').
export class CreateMessageDto extends BaseInteractionDto {
  @IsEnum(Canal)
  canal!: Canal;

  @IsString()
  @IsNotEmpty()
  contenu!: string;

  @IsOptional()
  @IsEnum(StatutCommunication)
  statutCommunication?: StatutCommunication;
}
