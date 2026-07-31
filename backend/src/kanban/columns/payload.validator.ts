import { BadRequestException } from "@nestjs/common";
import { ClassConstructor, plainToInstance } from "class-transformer";
import { validate, ValidationError } from "class-validator";

// Valide le payload brut d'une transition contre son DTO et rend l'instance typée.
// forbidNonWhitelisted : un champ absent du DTO est une valeur dérivée par le service
// (statut d'arrivée, type d'interaction, auteur). L'envoyer est une erreur du client,
// pas une donnée à ignorer en silence.
export async function validateAs<T extends object>(
  cls: ClassConstructor<T>,
  payload: unknown,
): Promise<T> {
  const dto = plainToInstance(cls, payload)
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  })

  if (errors.length > 0) {
    throw new BadRequestException(flattenErrors(errors))
  }

  return dto
}

function flattenErrors(errors: ValidationError[]): string[] {
  return errors.flatMap((error) =>
    error.constraints ? Object.values(error.constraints) : [],
  )
}
