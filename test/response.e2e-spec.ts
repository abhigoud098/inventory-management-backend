import { Controller, Get, INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppException } from '../src/common/app.exception';
import { ErrorCode } from '../src/common/error-codes.enum';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

@Controller()
class FixtureController {
  @Get('private') read() {
    return {
      passwordHash: 'hidden',
      accessToken: 'hidden',
      nested: {
        pin: 'hidden',
        refreshToken: 'hidden',
        amount: 2.5,
        optional: undefined,
      },
      date: new Date(0),
    };
  }
  @Get('invalid') invalid() {
    throw new AppException(ErrorCode.VALIDATION_ERROR, 'Invalid input', 422, [
      { field: 'phone', message: 'Invalid country code' },
    ]);
  }
  @Get('unknown') unknown() {
    throw new Error('private database details');
  }
}
describe('HTTP response boundary', () => {
  let app: INestApplication;
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [FixtureController],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });
  it('maps nulls, UTC dates and money and drops nested credentials', async () => {
    await request(app.getHttpServer())
      .get('/private')
      .expect(200, {
        success: true,
        data: {
          nested: { amount: '2.5', optional: null },
          date: '1970-01-01T00:00:00.000Z',
        },
      });
  });
  it('preserves explicit errors and details', async () => {
    await request(app.getHttpServer())
      .get('/invalid')
      .expect(422, {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid input',
          details: [{ field: 'phone', message: 'Invalid country code' }],
        },
      });
  });
  it('hides unexpected exceptions', async () => {
    const log = jest.spyOn(Logger, 'error').mockImplementation(() => undefined);
    try {
      await request(app.getHttpServer())
        .get('/unknown')
        .expect(500, {
          success: false,
          error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
        });
    } finally {
      log.mockRestore();
    }
  });
});
