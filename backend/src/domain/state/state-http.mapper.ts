import {
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  IllegalTransitionError,
  InvalidOutcomeChoiceError,
  InvalidRecontactDateError,
  MissingOutcomeChoiceError,
  MissingRecontactDateError,
  UnexpectedRecontactDateError,
} from './state.errors';

export function rethrowAsHttp(err: unknown): never {
  if (err instanceof IllegalTransitionError) {
    throw new UnprocessableEntityException(err.message);
  }
  if (
    err instanceof MissingOutcomeChoiceError ||
    err instanceof InvalidOutcomeChoiceError ||
    err instanceof MissingRecontactDateError ||
    err instanceof UnexpectedRecontactDateError ||
    err instanceof InvalidRecontactDateError
  ) {
    throw new BadRequestException(err.message);
  }
  throw err;
}
