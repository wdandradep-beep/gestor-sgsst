import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

import type { ErrorBody } from '../errors/app.exception';

interface NestValidationBody {
  message?: string | string[];
  error?: string;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<Request>();
    const response = context.getResponse<Response>();
    const traceId = this.resolveTraceId(request);
    const status: HttpStatus =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const body = this.resolveBody(exception, status);

    if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
      console.error(`[${traceId}] Error interno no controlado`, exception);
    }

    response.setHeader('x-trace-id', traceId);
    response.status(status).json({ ...body, traceId });
  }

  private resolveTraceId(request: Request): string {
    const provided = request.header('x-request-id');

    return provided && /^[a-zA-Z0-9._-]{8,100}$/.test(provided)
      ? provided
      : randomUUID();
  }

  private resolveBody(exception: unknown, status: HttpStatus): ErrorBody {
    if (!(exception instanceof HttpException)) {
      return {
        code: 'INTERNAL_ERROR',
        message: 'Ocurrió un error interno. Intenta nuevamente.',
        details: {},
      };
    }

    const response = exception.getResponse();

    if (typeof response === 'object' && response !== null && 'code' in response) {
      const body = response as ErrorBody;
      return {
        code: body.code,
        message: body.message,
        details: body.details ?? {},
      };
    }

    if (status === HttpStatus.BAD_REQUEST && typeof response === 'object' && response !== null) {
      const validation = response as NestValidationBody;
      const errors = Array.isArray(validation.message)
        ? validation.message
        : validation.message
          ? [validation.message]
          : [];

      return {
        code: 'VALIDATION_ERROR',
        message: 'Revisa la información enviada.',
        details: { errors },
      };
    }

    if (status === HttpStatus.PAYLOAD_TOO_LARGE) {
      return {
        code: 'FILE_TOO_LARGE',
        message: 'El archivo supera el tamaño máximo permitido de 10 MB.',
        details: {},
      };
    }

    return {
      code: `HTTP_${status}`,
      message: 'No fue posible completar la solicitud.',
      details: {},
    };
  }
}
