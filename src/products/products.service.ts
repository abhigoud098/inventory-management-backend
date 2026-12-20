import { phraseFilter } from '../common/utils/search.util';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma';
import { paginate } from '../common/utils/paginate';
import {
  CreateProductDto,
  SearchQuery,
  UpdateProductDto,
} from './dto/product.dto';
import { productSelect } from './dto/product.dto';
@Injectable()
export class ProductsService {
  constructor(private readonly db: PrismaService) {}
  list({ categoryId, search, page, limit }: SearchQuery) {
    return paginate(this.db.product, {
      page,
      limit,
      where: {
        categoryId: categoryId || undefined,
        ...phraseFilter(['name', 'sku', 'barcode'], search),
      },
      select: productSelect,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }
  get(id: string) {
    return this.db.product.findUniqueOrThrow({
      where: { id },
      select: productSelect,
    });
  }
  create(data: CreateProductDto) {
    return this.db.product.create({ data, select: productSelect });
  }
  update(id: string, data: UpdateProductDto) {
    return this.db.product.update({
      where: { id },
      data,
      select: productSelect,
    });
  }
  remove(id: string) {
    return this.db.product.delete({ where: { id }, select: productSelect });
  }
}
