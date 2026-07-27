import {
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  IllegalTransitionError,
  InvalidOutcomeChoiceError,
  MissingOutcomeChoiceError,
} from './state.errors';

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
