import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { mapPrismaError } from '../exceptions/prisma-error.mapper';
import { AppException } from '../app.exception';
import { ErrorCode } from '../error-codes.enum';

const codes: Partial<Record<number, ErrorCode>> = {
  400: ErrorCode.VALIDATION_ERROR,
  401: ErrorCode.UNAUTHORIZED,
  403: ErrorCode.FORBIDDEN,
  404: ErrorCode.NOT_FOUND,
  409: ErrorCode.CONFLICT,
  422: ErrorCode.VALIDATION_ERROR,
  429: ErrorCode.RATE_LIMITED,
};

function normalize(e: unknown): AppException {
  if (e instanceof AppException) return e;
  const prismaError = mapPrismaError(e);
  if (prismaError) return prismaError;
  if (e instanceof HttpException && e.getStatus() < 500) {
    const status = e.getStatus(),
      body = e.getResponse();
    const reason =
      typeof body === 'string' ? body : Reflect.get(body, 'message');
    return new AppException(
      codes[status] ?? ErrorCode.VALIDATION_ERROR,
      typeof reason === 'string' ? reason : e.message,
      status,
    );
  }
  return new AppException(
    ErrorCode.INTERNAL_ERROR,
    'Internal server error',
    e instanceof HttpException ? e.getStatus() : 500,
  );
}
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const failure = normalize(exception);
    const { code, message, details } = failure;
    if (failure.getStatus() >= 500)
      Logger.error(
        exception instanceof Error ? exception.name : 'Unknown exception',
        'HTTP',
      );
    if (!res.headersSent)
      res
        .status(failure.getStatus())
        .json({ success: false, error: { code, message, details } });
  }
}
