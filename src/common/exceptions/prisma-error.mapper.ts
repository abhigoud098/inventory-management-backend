import { Prisma } from '../../generated/prisma/client';
import { AppException } from '../app.exception';
import { ErrorCode } from '../error-codes.enum';

const publicFields = new Set([
  'sku',
  'email',
  'phone',
  'id',
  'invoiceNumber',
  'username',
  'mobile',
]);

export function mapPrismaError(error: unknown): AppException | undefined {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return;
  if (error.code === 'P2025')
    return new AppException(ErrorCode.NOT_FOUND, 'Record not found', 404);
  if (error.code === 'P2003')
    return new AppException(
      ErrorCode.CONFLICT,
      'Linked record missing or in use',
      409,
    );
  if (error.code !== 'P2002') return;
  const target = error.meta?.target;
  const fields = Array.isArray(target)
    ? target.filter(
        (key): key is string =>
          typeof key === 'string' && publicFields.has(key),
      )
    : [];
  return new AppException(
    ErrorCode.CONFLICT,
    'A record with this value already exists',
    409,
    fields.length
      ? fields.map((field) => ({ field, message: 'Already in use' }))
      : undefined,
  );
}
