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

        const status = exception instanceof HttpException
            ? exception.getStatus()
            : HttpStatus.INTERNAL_SERVER_ERROR;

        const error = this.extractMessage(exception, status);

        if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
            this.logger.error(
                'Erreur non gérée',
                exception instanceof Error ? exception.stack : String(exception),
            );
        }

        response.status(status).json({ success: false, error });
    }

    private extractMessage(exception: unknown, status: number): string {
        if (exception instanceof HttpException) {
            const res = exception.getResponse();
            if (typeof res === 'string') {
                return res;
            }
            if (res && typeof res === 'object') {
                const message = (res as { message?: unknown; error?: unknown }).message;
                if (typeof message === 'string') {
                    return message;
                }
                if (Array.isArray(message)) {
                    return message.join(', ');
                }
            }
            return exception.message;
        }

        return status >= HttpStatus.INTERNAL_SERVER_ERROR
            ? 'Une erreur interne est survenue.'
            : String(exception);
    }
}
