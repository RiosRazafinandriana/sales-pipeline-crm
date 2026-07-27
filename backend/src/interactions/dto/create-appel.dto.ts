import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { BaseInteractionDto } from './base-interaction.dto';
import { Canal, StatutAppel } from '../interactions.constants';
import { LeadStatus } from '../../domain/state/lead-status.enum';

// type = 'appel' : trace d'un appel. Durée et statut de communication requis,
// canal et notes (contenu) optionnels.
export class CreateAppelDto extends BaseInteractionDto {
  @IsInt()
  @Min(0)
  dureeAppel!: number;

  @IsEnum(StatutAppel)
  statutCommunication!: StatutAppel;

  @IsOptional()
  @IsEnum(Canal)
  canal?: Canal;

  @IsOptional()
  @IsString()
  contenu?: string;

  // Statut de lead résultant, à préciser quand l'issue de l'appel autorise
  // plusieurs cibles (ex. `a_repondu` -> intéressé | perdu). Ici on ne valide
  // que la forme (une valeur de LeadStatus) : la cohérence issue/choix et le
  // caractère obligatoire sont tranchés par la couche de règles (domaine),
  // seule source de vérité de ces règles.
  @IsOptional()
  @IsEnum(LeadStatus)
  resultingLeadStatus?: LeadStatus;
}
