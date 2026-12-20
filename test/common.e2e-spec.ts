import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { RegisterUserRequestDto } from '../src/auth/dto/register-user-request.dto';
import { RegisterDto } from '../src/shop/dto/auth.dto';
import { allWordsFilter, phraseFilter } from '../src/common/utils/search.util';
import { phoneNumber } from '../src/common/utils/phone.util';
import { PaginationQueryDto } from '../src/common/dto/pagination.dto';
import { pageMeta } from '../src/common/utils/paginate';

describe('Shared query policies', () => {
  it('keeps product phrases intact but splits user searches on spaces', () => {
    const fields = ['name', 'email'];
    const match = (contains: string) => ({ contains, mode: 'insensitive' });
    const group = (word: string) => ({
      OR: [{ name: match(word) }, { email: match(word) }],
    });
    expect(phraseFilter(fields, '  a  b ')).toEqual(group('a  b'));
    expect(allWordsFilter(fields, '  a  b ')).toEqual({
      AND: [group('a'), group('b')],
    });
    expect(phraseFilter(fields, '  ')).toEqual({});
    expect(allWordsFilter(fields)).toEqual({});
  });
  it('preserves defaults, limits and empty page counts', () => {
    expect(plainToInstance(PaginationQueryDto, {})).toEqual({
      page: 1,
      limit: 20,
    });
    expect(pageMeta(1, 20, 0).totalPages).toBe(0);
    expect(pageMeta(2, 20, 21).totalPages).toBe(2);
    expect(
      validateSync(
        plainToInstance(PaginationQueryDto, { page: '1', limit: '100' }),
      ),
    ).toHaveLength(0);
    expect(
      validateSync(
        plainToInstance(PaginationQueryDto, { page: '0', limit: '101' }),
      ),
    ).toHaveLength(2);
  });
});

describe('Registration policy compatibility', () => {
  const shop = {
    email: ' OWNER@Example.org ',
    name: 'Test',
    shopName: 'Test',
    password: 'abcdef',
    phone: '9876543210',
    pin: '0123',
  };
  it('normalizes shop email, GSTIN and country codes', () => {
    const dto = plainToInstance(RegisterDto, {
      ...shop,
      gstin: ' 23aabcu9603r1zm ',
    });
    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.email).toBe('owner@example.org');
    expect(dto.gstin).toBe('23AABCU9603R1ZM');
    expect(
      plainToInstance(RegisterDto, { ...shop, gstin: ' ' }).gstin,
    ).toBeNull();
    expect(phoneNumber('+91 98765 43210')).toBe('+919876543210');
    expect(phoneNumber('81234567', '+65')).toBe('+6581234567');
    expect(() => phoneNumber('0123456789')).toThrow(
      'Invalid phone number for India',
    );
    expect(() => phoneNumber('12345678', '+99')).toThrow(
      'Unsupported country code.',
    );
  });
  it('keeps PIN and password boundaries', () => {
    for (const pin of ['123', '1234567', '1a23']) {
      expect(
        validateSync(plainToInstance(RegisterDto, { ...shop, pin })).map(
          (e) => e.property,
        ),
      ).toEqual(['pin']);
    }
    expect(
      validateSync(
        plainToInstance(RegisterDto, {
          ...shop,
          password: ' 12345 ',
          pin: '123456',
        }),
      ).map((e) => e.property),
    ).toEqual(['password']);
  });
  it('retains the stricter template password and phone rules', () => {
    const dto = plainToInstance(RegisterUserRequestDto, {
      firstname: 'A',
      lastname: 'B',
      email: shop.email,
      mobile: 'invalid',
      password: shop.password,
      country: 'IN',
      emailVerificationCode: '1234',
    });
    expect(dto.email).toBe(shop.email);
    expect(
      validateSync(dto)
        .map((e) => e.property)
        .sort(),
    ).toEqual(['email', 'mobile', 'password']);
  });
});
