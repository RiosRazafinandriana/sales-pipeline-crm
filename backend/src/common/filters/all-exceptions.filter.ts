import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const { error, code } = this.extractDetails(exception, status);

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        'Erreur non gérée',
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    response.status(status).json({
      success: false,
      ...(code ? { code } : {}),
      error,
    });
  }

  private extractDetails(
    exception: unknown,
    status: number,
  ): { error: string; code?: string } {
    if (exception instanceof HttpException) {
      const res = exception.getResponse();
      if (typeof res === 'string') {
        return { error: res };
      }
      if (res && typeof res === 'object') {
        const details = res as {
          code?: unknown;
          message?: unknown;
          error?: unknown;
        };
        const code =
          typeof details.code === 'string' ? details.code : undefined;
        const message = details.message;
        if (typeof message === 'string') {
          return { error: message, code };
        }
        if (Array.isArray(message)) {
          return { error: message.join(', '), code };
        }
      }
      return { error: exception.message };
    }

    return {
      error:
        status >= HttpStatus.INTERNAL_SERVER_ERROR
          ? 'Une erreur interne est survenue.'
          : String(exception),
    };
  }
}
