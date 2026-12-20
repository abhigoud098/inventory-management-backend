import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { RolesGuard } from '@Common';
import { Sessions, ShopOriginGuard } from '../shop/session.service';
import { allow } from '../shop/roles';
import { SuccessMessage } from '../common/interceptors/response.interceptor';
import { ApiData } from '../common/swagger/response-schema';
import {
  CreateProductDto,
  UpdateProductDto,
  SearchQuery,
  ProductResponseDto,
} from './dto/product.dto';
import { ProductsService } from './products.service';

@ApiTags('Products')
@ApiSecurity({ shopAccess: [], shop: [] })
@UseGuards(ShopOriginGuard, Sessions, RolesGuard)
@allow('MANAGER', 'INVENTORY_MANAGER')
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}
  @Get()
  @allow('MANAGER', 'INVENTORY_MANAGER', 'CASHIER')
  @ApiData(ProductResponseDto, 'page')
  list(@Query() query: SearchQuery) {
    return this.products.list(query);
  }
  @Get(':id')
  @allow('MANAGER', 'INVENTORY_MANAGER', 'CASHIER')
  @ApiData(ProductResponseDto)
  get(@Param('id') id: string) {
    return this.products.get(id);
  }
  @Post()
  @SuccessMessage('Product created')
  @ApiData(ProductResponseDto, 'created')
  create(@Body() dto: CreateProductDto) {
    return this.products.create(dto);
  }
  @Patch(':id')
  @SuccessMessage('Product updated')
  @ApiData(ProductResponseDto, 'updated')
  update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.products.update(id, dto);
  }
  @Delete(':id')
  @SuccessMessage('Product deleted')
  @ApiData(ProductResponseDto, 'updated')
  remove(@Param('id') id: string) {
    return this.products.remove(id);
  }
}
