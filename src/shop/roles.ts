import { SetMetadata } from '@nestjs/common';
import { ROLES_KEY } from '../common/guards/role.guard';
export const routes = {
  OWNER: ['*'],
  MANAGER: [
    '/',
    '/pos',
    '/sales',
    '/customers',
    '/products',
    '/inventory/ledger',
    '/inventory/stock-count',
    '/inventory/batches',
    '/inventory/transfers',
    '/purchasing/suppliers',
    '/purchasing/orders',
    '/finance/expenses',
    '/finance/reports',
    '/manage/activity',
    '/guide',
    '/report',
  ],
  CASHIER: ['/pos', '/sales', '/customers', '/guide', '/report'],
  INVENTORY_MANAGER: [
    '/',
    '/products',
    '/inventory/ledger',
    '/inventory/stock-count',
    '/inventory/batches',
    '/inventory/transfers',
    '/purchasing/suppliers',
    '/purchasing/orders',
    '/guide',
    '/report',
  ],
  ACCOUNTANT: [
    '/',
    '/sales',
    '/customers',
    '/purchasing/orders',
    '/finance/expenses',
    '/finance/reports',
    '/guide',
    '/report',
  ],
};
export type Role = keyof typeof routes;
export function isRole(value: string): value is Role {
  return Object.hasOwn(routes, value);
}
export const home: Record<Role, string> = {
  OWNER: '/',
  MANAGER: '/',
  CASHIER: '/pos',
  INVENTORY_MANAGER: '/products',
  ACCOUNTANT: '/finance/reports',
};
export const allow = (...roles: Role[]) =>
  SetMetadata(ROLES_KEY, ['OWNER', ...roles]);
