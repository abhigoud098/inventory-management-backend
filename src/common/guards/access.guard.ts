import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticatedUser, UserType } from '../types';
import { PrismaService } from '../../prisma';
import { UserStatus } from '../../generated/prisma/client';

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthenticatedUser | undefined;
    if (!user) return false;
    return await this.validate(user);
  }

  async validate(user: AuthenticatedUser) {
    if (user.type !== UserType.User) throw new UnauthorizedException();
    const userInfo = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { status: true },
    });
    if (userInfo?.status !== UserStatus.Active)
      throw new UnauthorizedException();
    return true;
  }
}
