import { validationException } from '../src/common/app.exception';
import Redis from 'ioredis';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { Test } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { ShopModule } from '../src/shop/shop.module';
import { PrismaService } from '../src/prisma';
import { RedisService } from '../src/redis';

const database = process.env.SHOP_TEST_DATABASE_URL;
const redisUrl = process.env.SHOP_TEST_REDIS_URL;
const suite = database && redisUrl ? describe : describe.skip;
suite('Shop API', () => {
  it('isolates the owner, checks permissions and persists order items atomically', async () => {
    const url = new URL(database!);
    const schema = 'shop_test_' + randomUUID().replaceAll('-', '');
    url.searchParams.set('schema', schema);
    const env = { ...process.env, DATABASE_URL: url.href };
    execFileSync(
      process.execPath,
      [
        require.resolve('prisma/build/index.js'),
        'db',
        'push',
        '--skip-generate',
      ],
      { env },
    );
    const redis = new Redis(redisUrl!, {
      keyPrefix: schema + ':',
      maxRetriesPerRequest: 1,
    });
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              DATABASE_URL: url.href,
              jwt: { shop: { access: randomUUID(), refresh: randomUUID() } },
            }),
          ],
        }),
        ShopModule,
      ],
    })
      .overrideProvider(RedisService)
      .useValue({ client: redis })
      .compile();
    const app = module.createNestApplication();
    app.use(cookieParser());
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        exceptionFactory: validationException,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    const db = app.get(PrismaService);
    try {
      await app.init();
      const http = request.agent(app.getHttpServer());
      const denied = await http.get('/products').expect(401);
      expect(denied.body).toEqual({
        success: false,
        error: { code: 'UNAUTHORIZED', message: expect.any(String) },
      });
      const invalid = await http
        .post('/shop/auth/register')
        .send({})
        .expect(400);
      expect(invalid.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'email',
            message: expect.any(String),
          }),
        ]),
      );
      await http.get('/api/products').expect(404);
      const owner = {
        name: 'Test',
        email: 'Owner@example.org',
        phone: '9876543210',
        shopName: 'Shop',
        pin: '0123',
        password: 'test-password',
      };
      const registered = await http
        .post('/shop/auth/register')
        .send(owner)
        .expect(201);
      const { body } = registered;

      const cookies = (headers: string[]) =>
        headers.map((v) => v.split(';')[0]);
      const initial = cookies(registered.get('Set-Cookie')!);
      expect(initial.map((v) => v.split('=')[0]).sort()).toEqual([
        'sessionid',
        'shopsavy_access_token',
        'shopsavy_refresh_token',
      ]);
      for (const value of registered.get('Set-Cookie')!)
        expect(value).toContain('HttpOnly');
      expect(body.data.user.password).toBeUndefined();
      expect(body.data.accessToken).toBeUndefined();
      expect(body.data.refreshToken).toBeUndefined();
      await http.post('/shop/auth/register').send(owner).expect(409);
      const client = request(app.getHttpServer());
      await http.get('/products').expect(200);
      await http
        .post('/shop/auth/logout')
        .set('Origin', 'https://untrusted.invalid')
        .expect(403);
      await client
        .post('/shop/auth/refresh')
        .set('Cookie', initial.slice(1))
        .expect(401);
      const renewed = await http.post('/shop/auth/refresh').expect(200);
      expect(renewed.body.data).toBeNull();
      const active = cookies(renewed.get('Set-Cookie')!);
      expect(active[1]).not.toEqual(initial[1]);
      expect(active[2]).not.toEqual(initial[2]);
      await client
        .post('/shop/auth/refresh')
        .set('Cookie', initial)
        .expect(401);
      await client.get('/products').set('Cookie', initial).expect(401);
      await http.get('/shop/auth/session').expect(200);
      const product = { id: 'p1', name: 'Tea', sku: 'Tea123', stock: 4 };
      const created = await http
        .post('/products')
        .send(product)
        .expect(201);
      expect(created.body).toMatchObject({
        success: true,
        message: 'Product created',
        data: product,
      });
      const duplicate = await http
        .post('/products')
        .send({ ...product, id: 'p2' })
        .expect(409);
      expect(duplicate.body.error.code).toBe('CONFLICT');
      await http
        .patch('/products/p1')
        .send({ sellingPrice: 10 })
        .expect(200);
      expect(
        (await http.get('/products?search=tea1').expect(200)).body.data,
      ).toHaveLength(1);
      const one = await http.get('/products/p1').expect(200);
      expect(one.body).toEqual({
        success: true,
        data: expect.objectContaining({
          sellingPrice: '10',
          barcode: null,
          createdAt: expect.stringMatching(/Z$/),
        }),
      });
      const missing = await http.get('/products/missing').expect(404);
      expect(missing.body).toEqual({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Record not found' },
      });
      const page = await http
        .get('/products?search=tea&page=2&limit=1')
        .expect(200);
      expect(page.body).toEqual({
        success: true,
        data: [],
        meta: { page: 2, limit: 1, total: 1, totalPages: 1 },
      });
      const bad = await http.get('/products?limit=101').expect(400);
      expect(bad.body.error).toMatchObject({
        code: 'VALIDATION_ERROR',
        message: 'Invalid input',
        details: [{ field: 'limit' }],
      });
      const sale = {
        id: 's',
        invoiceNumber: 'INV-1',
        storeId: body.data.store.id,
        grandTotal: 10,
        items: [
          {
            productId: 'p1',
            productName: 'Tea',
            quantity: 1,
            unitPrice: 10,
            total: 10,
          },
        ],
      };
      const badSale = await http
        .post('/sales')
        .send({ ...sale, items: [{}] })
        .expect(400);
      expect(badSale.body.error.details).toContainEqual(
        expect.objectContaining({ field: 'items.0.productId' }),
      );
      const saved = await http.post('/sales').send(sale).expect(201);
      expect(saved.body.data.items[0].total).toBe('10');
      expect(
        (await http.get('/reports/summary').expect(200)).body.data,
      ).toMatchObject({ salesCount: 1, totalSales: '10', lowStockCount: 1 });
      await http
        .post('/sales')
        .send({
          ...sale,
          id: 's2',
          invoiceNumber: 'INV-2',
          items: [{ ...sale.items[0], productId: 'missing' }],
        })
        .expect(409);
      expect(await db.sale.count()).toBe(1);
      for (const path of [
        'customers',
        'suppliers',
        'inventory/batches',
        'inventory/stock-movements',
        'purchase-orders',
        'sales',
        'categories',
        'activity-logs',
        'staff',
      ])
        await http.get('/' + path).expect(200);

      const logout = await http.post('/shop/auth/logout').expect(200);
      expect(cookies(logout.get('Set-Cookie')!)).toEqual([
        'sessionid=',
        'shopsavy_access_token=',
        'shopsavy_refresh_token=',
      ]);
      await client
        .post('/shop/auth/refresh')
        .set('Cookie', active)
        .expect(401);
      await client.get('/products').set('Cookie', active).expect(401);
      await http.get('/products').expect(401);
      const login = await http
        .post('/shop/auth/login')
        .send({ identifier: owner.phone, password: owner.password })
        .expect(200);
      expect(login.body.data.accessToken).toBeUndefined();
      expect(login.body.data.refreshToken).toBeUndefined();
      expect(cookies(login.get('Set-Cookie')!)[0]).not.toEqual(active[0]);
      await http.get('/products').expect(200);
      await http
        .post('/shop/auth/reset-password')
        .send({
          identifier: owner.email,
          pin: owner.pin,
          newPassword: 'changed-password',
        })
        .expect(200);
      await http.get('/shop/auth/session').expect(401);
      const staff = await db.staff.findFirstOrThrow();
      await db.staff.update({
        where: { id: staff.id },
        data: { role: 'CASHIER' },
      });
      const staffLogin = await http
        .post('/shop/auth/staff-pin')
        .send({ staffId: staff.id, pin: owner.pin })
        .expect(200);
      expect(staffLogin.body.data.accessToken).toBeUndefined();
      await http.get('/products').expect(200);
      await http.delete('/products/p1').expect(403);
      await http.post('/shop/auth/logout').expect(200);
      await http.get('/products').expect(401);
    } finally {
      await db.$executeRawUnsafe(
        'DROP SCHEMA IF EXISTS "' + schema + '" CASCADE',
      );
      await app.close();
      const keys = await redis.keys(schema + ':*');
      if (keys.length)
        await redis.del(...keys.map((key) => key.slice(schema.length + 1)));
      await redis.quit();
    }
  }, 180000);
});
