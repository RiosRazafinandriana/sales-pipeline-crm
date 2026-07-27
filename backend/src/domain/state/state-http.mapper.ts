import {
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  IllegalTransitionError,
  InvalidOutcomeChoiceError,
  MissingOutcomeChoiceError,
} from './state.errors';

// Traduit une erreur métier de la couche de règles pure (sans dépendance NestJS)
// en exception HTTP, à la frontière applicative (orchestrateur). Toute autre
// erreur est relancée telle quelle.
//   IllegalTransitionError        -> 422 (transition interdite par la machine à états)
//   Missing/InvalidOutcomeChoice  -> 400 (entrée client incohérente avec l'issue)
export function rethrowAsHttp(err: unknown): never {
  if (err instanceof IllegalTransitionError) {
    throw new UnprocessableEntityException(err.message);
  }
  if (
    err instanceof MissingOutcomeChoiceError ||
    err instanceof InvalidOutcomeChoiceError
  ) {
    throw new BadRequestException(err.message);
  }
  throw err;
}
