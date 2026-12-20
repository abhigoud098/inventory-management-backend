import { AppException } from '../app.exception';
import { ErrorCode } from '../error-codes.enum';
import { Injectable, ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { JWT_AUTH } from '../common.constants';

@Injectable()
export class JwtAuthGuard extends AuthGuard(JWT_AUTH) {
  handleRequest<TUser>(
    err: unknown,
    user: TUser,
    info: unknown,
    context: ExecutionContext,
    status?: unknown,
  ): TUser {
    if (info instanceof Error && info.name === 'TokenExpiredError')
      throw new AppException(ErrorCode.TOKEN_EXPIRED, 'Token expired', 401);
    return super.handleRequest<TUser>(err, user, info, context, status);
  }
}
