import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { ApiTags, ApiSecurity } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { RolesGuard } from '@Common';
import { allow, home, routes } from './roles';
import { ShopOriginGuard, Sessions, ShopRequest } from './session.service';
import { ShopAuthService } from './shop-auth.service';
import { ShopService } from './shop.service';

import {
  ActivityDto,
  ContactQuery,
  SaleDto,
  StockQuery,
  StoreQuery,
  SummaryQuery,
} from './dto/shop.dto';
const inventory = () => allow('MANAGER', 'INVENTORY_MANAGER');
const finance = () => allow('MANAGER', 'ACCOUNTANT');
const sales = () => allow('MANAGER', 'ACCOUNTANT', 'CASHIER');

@ApiSecurity({ shopAccess: [], shop: [] })
@Controller()
@UseGuards(ShopOriginGuard, Sessions, RolesGuard)
export class ShopController {
  constructor(
    private readonly shop: ShopService,
    private readonly auth: ShopAuthService,
  ) {}
  @ApiTags('Shop auth')
  @Get('shop/auth/session')
  @allow('MANAGER', 'CASHIER', 'ACCOUNTANT', 'INVENTORY_MANAGER')
  session(@Req() req: ShopRequest) {
    const { id, name, email, phone, type } = req.user;
    return {
      user: { id, name, email, phone, role: type },
      home: home[type],
      routes: routes[type],
    };
  }
  @ApiTags('Staff')
  @Get('staff')
  @allow()
  staff(@Query() q: PaginationQueryDto) {
    return this.auth.listStaff(q);
  }
  @ApiTags('Shop users')
  @Get('shop/users/contact')
  @allow()
  async contact(@Query() q: ContactQuery) {
    return this.auth.findUserByContact(q.email, q.phone);
  }
  @ApiTags('Customers')
  @Get('customers')
  @sales()
  customers(@Query() q: PaginationQueryDto) {
    return this.shop.customers(q);
  }
  @ApiTags('Suppliers')
  @Get('suppliers')
  @inventory()
  suppliers(@Query() q: PaginationQueryDto) {
    return this.shop.suppliers(q);
  }
  @ApiTags('Categories')
  @Get('categories')
  @allow('MANAGER', 'INVENTORY_MANAGER', 'CASHIER')
  categories(@Query() q: PaginationQueryDto) {
    return this.shop.categories(q);
  }
  @ApiTags('Inventory')
  @Get('inventory/batches')
  @inventory()
  async batches(@Query() q: StoreQuery) {
    return this.shop.batches(q);
  }
  @ApiTags('Inventory')
  @Get('inventory/stock-movements')
  @inventory()
  async movements(@Query() q: StockQuery) {
    return this.shop.movements(q);
  }
  @ApiTags('Sales')
  @Get('sales')
  @sales()
  async sales(@Query() q: StoreQuery) {
    return this.shop.sales(q);
  }
  @ApiTags('Sales')
  @Post('sales')
  @allow('MANAGER', 'CASHIER')
  async createSale(@Body() dto: SaleDto) {
    return this.shop.createSale(dto);
  }
  @ApiTags('Purchase orders')
  @Get('purchase-orders')
  @allow('MANAGER', 'INVENTORY_MANAGER', 'ACCOUNTANT')
  async orders(@Query() q: StoreQuery) {
    return this.shop.orders(q);
  }
  @ApiTags('Reports')
  @Get('reports/summary')
  @finance()
  async summary(@Query() q: SummaryQuery) {
    return this.shop.summary(q.storeId);
  }
  @ApiTags('Activity logs')
  @Get('activity-logs')
  @allow('MANAGER')
  async logs(@Query() q: PaginationQueryDto) {
    return this.shop.logs(q);
  }
  @ApiTags('Activity logs')
  @Post('activity-logs')
  @allow('MANAGER')
  async log(@Body() dto: ActivityDto, @Req() req: ShopRequest) {
    return this.shop.log(dto, req.user);
  }
}
