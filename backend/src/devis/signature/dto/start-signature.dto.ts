import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class StartSignatureDto {
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  fullName!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  role!: string;

  /**
   * Facteur de connaissance : le numéro complet est en base mais n'est jamais
   * transmis par email. Le signataire doit donc le connaître par ailleurs, ce
   * qu'un simple accès à la boîte mail du destinataire ne procure pas.
   */
  @IsString()
  @Matches(/^\d{4}$/, {
    message: 'Indiquez les 4 derniers chiffres du numéro de téléphone.',
  })
  phoneLast4!: string;
}
