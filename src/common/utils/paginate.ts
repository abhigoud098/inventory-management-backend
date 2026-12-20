import type { Prisma } from '../../generated/prisma/client';
import type { PageMetaDto } from '../dto/page-meta.dto';
import type { PaginationQueryDto } from '../dto/pagination.dto';

export function pageMeta(
  page: number,
  limit: number,
  total: number,
): PageMetaDto {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}
type Query<M> = Prisma.Args<M, 'findMany'>;
export async function paginate<M, A extends Query<M>>(
  model: M,
  args: A & PaginationQueryDto,
) {
  const { page, limit, ...query } = args;
  const where = 'where' in query ? query.where : undefined;
  // Prisma generates a distinct overloaded delegate per model. Keep the adapter local.
  const delegate = model as unknown as {
    findMany(options: object): Promise<Prisma.Result<M, A, 'findMany'>>;
    count(options: object): Promise<number>;
  };
  const [items, total] = await Promise.all([
    delegate.findMany({ ...query, skip: (page - 1) * limit, take: limit }),
    delegate.count({ where }),
  ]);
  return { items, meta: pageMeta(page, limit, total) };
}
