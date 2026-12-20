import { AppException } from '../common/app.exception';
import { ErrorCode } from '../common/error-codes.enum';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  HttpException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Request, Response } from 'express';
import { PrismaService } from '../prisma';
import { RedisService } from '../redis';
import { isRole, Role } from './roles';

type Kind = 'access' | 'refresh';
type Identity = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  role: string;
  updatedAt: Date;
};
export type ShopRequest = Request & {
  user: Identity & { type: Role; source: 'staff' | 'shopUser' };
};
const ttl = { access: 900, refresh: 604800 };

type Source = ShopRequest['user']['source'];
type Claims = {
  sub: string;
  source: Source;
  version: number;
  tokenType: Kind;
  sid: string;
  jti: string;
};
const sessionKey = (sid: string) => 'shop:session:' + sid;
const digest = (cookie: string) =>
  createHash('sha256').update(cookie).digest('hex');
export const shopCookies = {
  access: 'shopsavy_access_token',
  refresh: 'shopsavy_refresh_token',
  session: 'sessionid',
} as const;
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
};
const refreshOptions = {
  ...cookieOptions,
  path: '/shop/auth',
};

@Injectable()
export class ShopOriginGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Request>();
    const origin = req.headers.origin;
    if (!origin || ['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
    const allowed = ['SERVER_URL', 'APP_WEB_URL', 'ADMIN_WEB_URL'].some(
      (key) => {
        const url = this.config.get<string>(key);
        return url && new URL(url).origin === origin;
      },
    );
    if (
      allowed ||
      (process.env.NODE_ENV !== 'production' &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
    )
      return true;
    throw new ForbiddenException('Untrusted request origin');
  }
}
// A concurrent refresh must never recreate a logged-out session.
const rotateSession = `
 if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
 redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
 return 1
`;

@Injectable()
export class Sessions implements CanActivate {
  constructor(
    private readonly db: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly redis: RedisService,
  ) {}
  private secret(kind: Kind) {
    const secret = this.config.get<string>('jwt.shop.' + kind);
    if (!secret || secret.length < 32)
      throw new ServiceUnavailableException(
        'Shop token secrets not configured',
      );
    return secret;
  }
  async limit(req: Request) {
    this.secret('access');
    this.secret('refresh');
    const key = 'shop:auth:' + req.ip;
    const count = await this.redis.client.incr(key);
    if (count === 1) await this.redis.client.expire(key, 60);
    if (count > 5) throw new HttpException('Too many attempts', 429);
  }
  private tokens(user: Identity, source: Source, sid: string, jti: string) {
    if (!isRole(user.role)) throw new UnauthorizedException();
    const { id: sub, name, email, phone, role, updatedAt } = user;
    const sign = (kind: Kind) =>
      this.jwt.sign(
        {
          sub,
          name,
          email,
          phone,
          role,
          source,
          sid,
          jti,
          version: updatedAt.getTime(),
          tokenType: kind,
        },
        { secret: this.secret(kind), algorithm: 'HS256', expiresIn: ttl[kind] },
      );
    return { accessToken: sign('access'), refreshToken: sign('refresh') };
  }
  async issue(res: Response, user: Identity, source: Source) {
    const cookie = randomBytes(32).toString('base64url');
    const sid = digest(cookie),
      jti = randomUUID();
    const tokens = this.tokens(user, source, sid, jti);
    await this.redis.client.set(sessionKey(sid), jti, 'EX', ttl.refresh);
    this.setCookies(res, cookie, tokens);
  }
  private setCookies(
    res: Response,
    cookie: string,
    tokens: { accessToken: string; refreshToken: string },
  ) {
    res.setHeader('Cache-Control', 'no-store');
    res.cookie(shopCookies.session, cookie, {
      ...cookieOptions,
      maxAge: ttl.refresh * 1000,
    });
    res.cookie(shopCookies.access, tokens.accessToken, {
      ...cookieOptions,
      maxAge: ttl.access * 1000,
    });
    res.cookie(shopCookies.refresh, tokens.refreshToken, {
      ...refreshOptions,
      maxAge: ttl.refresh * 1000,
    });
  }
  private verify(req: Request, kind: Kind) {
    const token = req.cookies?.[shopCookies[kind]];
    const cookie = req.cookies?.[shopCookies.session];
    if (typeof token !== 'string' || typeof cookie !== 'string')
      throw new UnauthorizedException('Missing session or ' + kind + ' cookie');
    const secret = this.secret(kind);
    let claims: Claims;
    try {
      claims = this.jwt.verify<Claims>(token, {
        secret,
        algorithms: ['HS256'],
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'TokenExpiredError')
        throw new AppException(ErrorCode.TOKEN_EXPIRED, 'Token expired', 401);
      throw new UnauthorizedException('Invalid or expired ' + kind + ' token');
    }
    if (
      !claims.sub ||
      claims.sid !== digest(cookie) ||
      !claims.jti ||
      claims.tokenType !== kind ||
      !['staff', 'shopUser'].includes(claims.source)
    )
      throw new UnauthorizedException();
    return claims;
  }
  private async identity({ sub: id, source, version }: Claims) {
    const select = {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      updatedAt: true,
    };
    const user =
      source === 'staff'
        ? await this.db.staff.findFirst({ where: { id, active: true }, select })
        : await this.db.shopUser.findUnique({ where: { id }, select });
    if (!user || !isRole(user.role) || user.updatedAt.getTime() !== version)
      throw new UnauthorizedException('Account changed. Sign in again.');
    return { ...user, type: user.role, source };
  }
  async refresh(req: Request, res: Response) {
    const claims = this.verify(req, 'refresh');
    const cookie = req.cookies[shopCookies.session];
    const user = await this.identity(claims);
    const next = randomUUID();
    const tokens = this.tokens(user, user.source, claims.sid, next);
    const changed = await this.redis.client.eval(
      rotateSession,
      1,
      sessionKey(claims.sid),
      claims.jti,
      next,
      ttl.refresh,
    );
    if (!changed)
      throw new UnauthorizedException('Session expired or token already used');
    this.setCookies(res, cookie, tokens);
  }
  async logout(req: Request, res: Response) {
    res.clearCookie(shopCookies.session, cookieOptions);
    res.clearCookie(shopCookies.access, cookieOptions);
    res.clearCookie(shopCookies.refresh, refreshOptions);
    const claims = this.verify(
      req,
      req.cookies?.[shopCookies.refresh] ? 'refresh' : 'access',
    );
    const key = sessionKey(claims.sid);
    const revoked = await this.redis.client.eval(
      "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0",
      1,
      key,
      claims.jti,
    );
    if (!revoked) throw new UnauthorizedException('Session no longer active');
  }
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<ShopRequest>();
    const claims = this.verify(req, 'access');
    if ((await this.redis.client.get(sessionKey(claims.sid))) !== claims.jti)
      throw new UnauthorizedException('Session no longer active');
    req.user = await this.identity(claims);
    return true;
  }
}
