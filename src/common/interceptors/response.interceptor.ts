import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  SetMetadata,
} from '@nestjs/common';
import { REDIRECT_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { map } from 'rxjs';
import { serialize } from '../utils/serialize.util';
const messageKey = 'response:message';
export const SuccessMessage = (message: string) =>
  SetMetadata(messageKey, message);
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  private readonly reflector = new Reflector();
  intercept(context: ExecutionContext, next: CallHandler) {
    if (
      context.getType() !== 'http' ||
      Reflect.hasMetadata(REDIRECT_METADATA, context.getHandler())
    )
      return next.handle();
    const method = context.switchToHttp().getRequest<Request>().method;
    const message = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
      ? this.reflector.get<string>(messageKey, context.getHandler())
      : undefined;
    return next.handle().pipe(
      map((result: unknown) => {
        const page =
          result &&
          typeof result === 'object' &&
          'items' in result &&
          Array.isArray(result.items) &&
          'meta' in result
            ? result
            : null;
        return {
          success: true,
          ...(message ? { message } : {}),
          data: serialize(page ? page.items : result),
          ...(page ? { meta: page.meta } : {}),
        };
      }),
    );
  }
}
