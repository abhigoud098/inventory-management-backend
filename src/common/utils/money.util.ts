import { Prisma } from '../../generated/prisma/client';
const money = new Set(
  'purchasePrice sellingPrice mrp costPrice subtotal tax grandTotal discountTotal taxTotal unitPrice discount total amount balanceAfter outstandingBalance creditLimit totalPurchases totalSales totalExpenses'.split(
    ' ',
  ),
);

export function formatMoney(value: number | Prisma.Decimal) {
  return new Prisma.Decimal(value).toFixed();
}
export function isMoneyField(field: string) {
  return money.has(field);
}
