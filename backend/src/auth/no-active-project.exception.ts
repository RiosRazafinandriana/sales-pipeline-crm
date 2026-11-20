import { ForbiddenException } from '@nestjs/common';
import {
  NO_ACTIVE_PROJECT_CODE,
  NO_ACTIVE_PROJECT_MESSAGE,
} from './auth.constants';

export class NoActiveProjectException extends ForbiddenException {
  constructor() {
    super({
      code: NO_ACTIVE_PROJECT_CODE,
      message: NO_ACTIVE_PROJECT_MESSAGE,
    });
  }
}
