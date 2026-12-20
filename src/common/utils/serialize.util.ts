import { Prisma } from '../../generated/prisma/client';
import { formatMoney, isMoneyField } from './money.util';
import { formatUtcDate } from './date.util';
const privateField =
  /^(password(Hash|Salt)?|.*token|pin|salt|secret|otp|__.*|_count)$/i;
export function serialize(value: unknown, key = ''): unknown {
  if (value == null) return null;
  if (value instanceof Date) return formatUtcDate(value);
  if (Prisma.Decimal.isDecimal(value)) return formatMoney(value);
  if (typeof value === 'number' && isMoneyField(key)) return formatMoney(value);
  if (typeof value === 'bigint') return value.toString();
  if (Array.isArray(value)) return value.map((item) => serialize(item));
  if (typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([k]) => !privateField.test(k))
      .map(([k, v]) => [k, serialize(v, k)]),
  );
}
