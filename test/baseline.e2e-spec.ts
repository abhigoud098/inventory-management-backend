import { getQueueToken } from '@nestjs/bullmq';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { INestApplication, Module, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import Redis from 'ioredis';
import request from 'supertest';
import routes from './swagger-routes.json';

const mockSend = jest.fn();
jest.mock('resend', () => ({
  Resend: jest.fn(() => ({ emails: { send: mockSend } })),
}));

const database = process.env.SHOP_TEST_DATABASE_URL;
const redisUrl = process.env.SHOP_TEST_REDIS_URL;
const suite = database && redisUrl ? describe : describe.skip;
const schema = 'baseline_' + randomUUID().replaceAll('-', '');
const origin = 'http://localhost:5173';
const credentials = { email: 'user@example.org', password: randomUUID() };
const owner = {
  ...credentials,
  name: 'Owner',
  phone: '9876543210',
  shopName: 'Test',
  pin: '0420',
};

function cookies(response: request.Response) {
  return response.get('Set-Cookie')!.map((header) => header.split(';')[0]);
}

suite('Pre-refactor HTTP baseline', () => {
  let app: INestApplication;
  let redis: Redis;
  const client = () => request(app.getHttpServer());
  beforeAll(async () => {
    const url = new URL(database!);
    url.searchParams.set('schema', schema);
    Object.assign(process.env, {
      DATABASE_URL: url.href,
      REDIS_URI: redisUrl,
      RESEND_API_KEY: 'test-only',
      RESEND_FROM_EMAIL: 'sender@example.org',
      ENABLE_METRICS: 'false',
      NODE_ENV: 'test',
      APP_ENV: 'test',
      APP_WEB_URL: origin,
      ADMIN_WEB_URL: 'http://localhost:5174',
      JWT_SECRET: randomUUID(),
      SHOP_JWT_SECRET: randomUUID(),
      JWT_REFRESH_SECRET: randomUUID(),
    });
    redis = new Redis(redisUrl!, {
      keyPrefix: schema + ':',
      maxRetriesPerRequest: 1,
    });
    // ConfigModule reads its environment when the application module is imported.
    await import('@Common');
    const { AppModule } = await import('../src/app.module');
    const { MailModule, MailService } = await import('../src/mail');
    const { RedisService } = await import('../src/redis');
    const { UsersService } = await import('../src/users');
    const { ResponseInterceptor } =
      await import('../src/common/interceptors/response.interceptor');
    const { HttpExceptionFilter } =
      await import('../src/common/filters/http-exception.filter');
    const { validationException } = await import('../src/common/app.exception');
    const { MAIL_QUEUE } = await import('../src/mail/mail.constants');
    @Module({
      providers: [
        MailService,
        { provide: getQueueToken(MAIL_QUEUE), useValue: {} },
      ],
      exports: [MailService],
    })
    class NoMailQueue {}
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideModule(MailModule)
      .useModule(NoMailQueue)
      .overrideProvider(RedisService)
      .useValue({ client: redis })
      .compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidUnknownValues: true,
        stopAtFirstError: true,
        exceptionFactory: validationException,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalInterceptors(new ResponseInterceptor());
    execFileSync(
      process.execPath,
      [
        require.resolve('prisma/build/index.js'),
        'db',
        'push',
        '--skip-generate',
      ],
      { env: { ...process.env, DATABASE_URL: url.href } },
    );
    await app.init();
    await app
      .get(UsersService)
      .create({ ...credentials, firstname: 'Test', lastname: 'User' });
    await client().post('/shop/auth/register').send(owner).expect(201);
  }, 180000);

  afterAll(async () => {
    try {
      if (app) {
        const { PrismaService } = await import('../src/prisma');
        await app
          .get(PrismaService)
          .$executeRawUnsafe('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
      }
    } finally {
      await app?.close();
      if (redis) {
        const keys = await redis.keys(schema + ':*');
        if (keys.length)
          await redis.del(...keys.map((key) => key.slice(schema.length + 1)));
        await redis.quit();
      }
    }
  }, 30000);

  it('keeps documented routes, success statuses and authentication schemes', () => {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
      { autoTagControllers: false },
    );
    const actual = Object.entries(doc.paths)
      .flatMap(([path, ops]) =>
        Object.entries(ops).map(([method, op]) =>
          [
            method.toUpperCase(),
            path,
            Object.keys(op.responses)
              .filter((s) => s.startsWith('2'))
              .join(','),
            JSON.stringify(op.security ?? []),
          ].join(' '),
        ),
      )
      .sort();
    expect(actual).toEqual(routes);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('uses the local code without sending mail and supports resend after expiry', async () => {
    const { UtilsService } = await import('@Common');
    const { ConfigService } = await import('@nestjs/config');
    const config = app.get(ConfigService);
    const original = config.get('NODE_ENV');
    config.set('NODE_ENV', 'development');
    try {
      expect(app.get(UtilsService).isProduction()).toBe(false);
      const form = {
        email: 'local@example.org',
        firstname: 'Test',
        lastname: 'User',
        password: 'Test!8pass',
        country: 'IN',
      };
      const register = (emailVerificationCode?: string) =>
        client()
          .post('/auth/register')
          .send({ ...form, emailVerificationCode });
      const resend = () =>
        client()
          .post('/auth/send-code')
          .send({ email: form.email, type: 'register' });
      await register().expect(202);
      await resend().expect(429);
      const { PrismaService } = await import('../src/prisma');
      await app
        .get(PrismaService)
        .otp.updateMany({
          where: { target: form.email },
          data: { lastSentAt: new Date(Date.now() - 121000) },
        });
      await register('000000').expect(422);
      await resend().expect(201);
      await register('000000').expect(201);
      expect(mockSend).not.toHaveBeenCalled();
    } finally {
      config.set('NODE_ENV', original);
    }
  }, 30000);

  it('requires the emailed OTP before creating a user and rejects reuse', async () => {
    const form = {
      email: 'signup@example.org',
      firstname: 'Test',
      lastname: 'Owner',
      password: 'Test!8pass',
      country: 'IN',
    };
    const register = (emailVerificationCode?: string) =>
      client()
        .post('/auth/register')
        .send({ ...form, emailVerificationCode });
    const { UtilsService } = await import('@Common');
    jest.spyOn(app.get(UtilsService), 'isProduction').mockReturnValue(true);
    mockSend.mockResolvedValueOnce({ error: { message: 'Delivery failed' } });
    await register().expect(503);
    mockSend.mockResolvedValueOnce({ data: { id: 'test' }, error: null });
    const pending = await register().expect(202);
    expect(pending.get('Set-Cookie')).toBeUndefined();
    expect(pending.body.data.verificationRequired).toBe(true);
    expect(mockSend).toHaveBeenLastCalledWith(
      expect.objectContaining({ to: form.email, from: 'sender@example.org' }),
    );
    const code = mockSend.mock.calls[1][0].html.match(/\d{6}/)[0];
    expect(pending.body.data.email).not.toHaveProperty('code');
    await register().expect(429);
    await register(code === '123456' ? '654321' : '123456').expect(422);
    const { UsersService } = await import('../src/users');
    expect(await app.get(UsersService).isEmailExist(form.email)).toBe(false);
    const result = await register(code).expect(201);
    expect(result.get('Set-Cookie')).toBeDefined();
    expect(await app.get(UsersService).isEmailExist(form.email)).toBe(true);
    await register(code).expect(422);
  }, 30000);

  it('template login sets a 24-hour cookie, grants profile access and has no refresh endpoint', async () => {
    const auth = '/auth';
    const denied = await client()
      .post(auth + '/login')
      .send({ ...credentials, password: 'invalid' })
      .expect(401);
    expect(denied.body.error.code).toBe('INVALID_CREDENTIALS');
    const login = await client()
      .post(auth + '/login')
      .send(credentials)
      .expect(200);
    expect(login.body).toEqual({
      success: true,
      data: { type: 'user', expiresIn: 86400 },
    });
    expect(login.get('Set-Cookie')![0]).toMatch(
      /^__user__authToken=.*HttpOnly/,
    );
    const cookie = cookies(login);
    const profile = await client()
      .get('/users/me')
      .set('Referer', origin)
      .set('Cookie', cookie)
      .expect(200);
    expect(profile.body.data.email).toBe(credentials.email);
    await client()
      .post(auth + '/refresh')
      .set('Cookie', cookie)
      .expect(404);
    await client().post('/shop/auth/refresh').set('Cookie', cookie).expect(401);
  }, 30000);

  async function loginOwner() {
    const login = await client()
      .post('/shop/auth/login')
      .send({ identifier: owner.email, password: owner.password })
      .expect(200);
    expect(login.body.data.user.role).toBe('OWNER');
    expect(login.body.data.user.password).toBeUndefined();
    expect(login.body.data.accessToken).toBeUndefined();
    return cookies(login);
  }

  it('allows exactly one concurrent Redis rotation and revokes only the logged-out session', async () => {
    const initial = await loginOwner();
    const other = await loginOwner();
    const sid = initial
      .find((c) => c.startsWith('sessionid='))!
      .slice('sessionid='.length);
    const key =
      'shop:session:' + createHash('sha256').update(sid).digest('hex');
    const before = await redis.get(key);
    expect(before).toBeTruthy();
    const refresh = () =>
      client().post('/shop/auth/refresh').set('Cookie', initial);
    const results = await Promise.all([refresh(), refresh()]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
    const active = cookies(results.find((r) => r.status === 200)!);
    const after = await redis.get(key);
    expect(after).toBeTruthy();
    expect(after).not.toEqual(before);
    expect(await redis.ttl(key)).toBeGreaterThan(0);
    await client().get('/shop/auth/session').set('Cookie', initial).expect(401);
    await client().get('/shop/auth/session').set('Cookie', active).expect(200);
    await client().post('/shop/auth/logout').set('Cookie', active).expect(200);
    expect(await redis.get(key)).toBeNull();
    await client().post('/shop/auth/refresh').set('Cookie', active).expect(401);
    await client().get('/shop/auth/session').set('Cookie', other).expect(200);
  }, 30000);

  it('preserves the full product CRUD lifecycle and response envelope', async () => {
    const cookie = await loginOwner();
    const path = '/products';
    const product = {
      id: 'tea',
      sku: 'TEA-1',
      name: 'Tea',
      sellingPrice: 12.5,
    };
    const created = await client()
      .post(path)
      .set('Cookie', cookie)
      .send(product)
      .expect(201);
    expect(created.body).toMatchObject({
      success: true,
      message: 'Product created',
      data: { id: 'tea', sellingPrice: '12.5' },
    });
    const single = await client()
      .get(path + '/tea')
      .set('Cookie', cookie)
      .expect(200);
    expect(single.body).toEqual({ success: true, data: created.body.data });
    const updated = await client()
      .patch(path + '/tea')
      .set('Cookie', cookie)
      .send({ name: 'Green tea' })
      .expect(200);
    expect(updated.body.data.name).toBe('Green tea');
    const list = await client()
      .get(path + '?search=green')
      .set('Cookie', cookie)
      .expect(200);
    expect(list.body).toEqual({
      success: true,
      data: [updated.body.data],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    const removed = await client()
      .delete(path + '/tea')
      .set('Cookie', cookie)
      .expect(200);
    expect(removed.body).toEqual({
      success: true,
      message: 'Product deleted',
      data: updated.body.data,
    });
    const missing = await client()
      .get(path + '/tea')
      .set('Cookie', cookie)
      .expect(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
  }, 30000);
});
