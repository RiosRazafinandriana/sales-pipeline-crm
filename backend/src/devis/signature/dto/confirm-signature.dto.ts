import {
  IsBoolean,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Un tracé PNG encodé en data URL, plafonné pour tenir dans le bucket dédié. */
const PNG_DATA_URL = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;
const MAX_SIGNATURE_IMAGE_LENGTH = 2_000_000;

export class ConfirmSignatureDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Le code de validation comporte 6 chiffres.' })
  otp!: string;

  /**
   * Mention recopiée au clavier par le signataire (art. 1376 du Code civil :
   * somme en toutes lettres et en chiffres pour un engagement de payer). Le
   * texte attendu est calculé côté serveur et comparé : un champ pré-rempli
   * n'aurait aucune valeur probante.
   */
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  handwrittenMention!: string;

  @IsString()
  @MaxLength(MAX_SIGNATURE_IMAGE_LENGTH)
  @Matches(PNG_DATA_URL, { message: 'Tracé de signature invalide.' })
  signatureImage!: string;

  @IsBoolean()
  consentAccepted!: boolean;
}
