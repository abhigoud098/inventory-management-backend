import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { paginate } from '../common/utils/paginate';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma';
import { ActivityDto, SaleDto, StoreQuery, StockQuery } from './dto/shop.dto';
import type { ShopRequest } from './session.service';
@Injectable()
export class ShopService {
  constructor(private readonly db: PrismaService) {}
  customers({ page, limit }: PaginationQueryDto) {
    return paginate(this.db.customer, {
      page,
      limit,
      include: { udharTransactions: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }
  suppliers({ page, limit }: PaginationQueryDto) {
    return paginate(this.db.supplier, {
      page,
      limit,
      include: { transactions: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }
  categories({ page, limit }: PaginationQueryDto) {
    return paginate(this.db.category, {
      page,
      limit,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }
  batches({ page, limit, storeId }: StoreQuery) {
    return paginate(this.db.batch, {
      page,
      limit,
      where: { storeId },
      include: { product: true },
      orderBy: [{ expiryDate: 'asc' }, { id: 'asc' }],
    });
  }
  movements({ storeId, productId, page, limit }: StockQuery) {
    return paginate(this.db.stockMovement, {
      page,
      limit,
      where: { storeId, productId },
      orderBy: [{ date: 'desc' }, { id: 'asc' }],
    });
  }
  sales({ page, limit, storeId }: StoreQuery) {
    return paginate(this.db.sale, {
      page,
      limit,
      where: { storeId },
      include: { items: true, customer: true },
      orderBy: [{ date: 'desc' }, { id: 'asc' }],
    });
  }
  createSale({ items, ...sale }: SaleDto) {
    return this.db.sale.create({
      data: { ...sale, items: { create: items ?? [] } },
      include: { items: true },
    });
  }
  orders({ page, limit, storeId }: StoreQuery) {
    return paginate(this.db.purchaseOrder, {
      page,
      limit,
      where: { storeId },
      include: { items: true, supplier: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });
  }
  logs({ page, limit }: PaginationQueryDto) {
    return paginate(this.db.activityLog, {
      page,
      limit,

      orderBy: [{ timestamp: 'desc' }, { id: 'asc' }],
    });
  }
  log({ id, action, details }: ActivityDto, user: ShopRequest['user']) {
    return this.db.activityLog.create({
      data: {
        id: id ?? 'act_' + Date.now(),
        action,
        details,
        actor: user.name || user.id,
        role: user.role,
      },
    });
  }
  async summary(storeId?: string) {
    const [productsCount, lowStockCount, sales, expenses] = await Promise.all([
      this.db.product.count(),
      this.db.product.count({ where: { stock: { lte: 10 } } }),
      this.db.sale.aggregate({
        where: { storeId },
        _sum: { grandTotal: true },
        _count: { id: true },
      }),
      this.db.expense.aggregate({ where: { storeId }, _sum: { amount: true } }),
    ]);
    return {
      productsCount,
      lowStockCount,
      totalSales: sales._sum.grandTotal ?? 0,
      salesCount: sales._count.id,
      totalExpenses: expenses._sum.amount ?? 0,
    };
  }
}
