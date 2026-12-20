import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import {
  IsString,
  IsNumber,
  IsOptional,
  IsInt,
  Matches,
  IsISO8601,
  ValidateNested,
  IsArray,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class StoreQuery extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  storeId?: string;
}
export class SummaryQuery extends PickType(StoreQuery, ['storeId'] as const) {}
export class StockQuery extends StoreQuery {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  productId?: string;
}
export class ContactQuery {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  email?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;
}
export class ActivityDto {
  @ApiProperty()
  @Matches(/\S/, { message: '$property is required and cannot be blank' })
  action!: string;
  @ApiProperty()
  @Matches(/\S/, { message: '$property is required and cannot be blank' })
  details!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  id?: string;
}
export class SaleItemDto {
  @ApiProperty()
  @Matches(/\S/, { message: '$property is required and cannot be blank' })
  productId!: string;
  @ApiProperty()
  @Matches(/\S/, { message: '$property is required and cannot be blank' })
  productName!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  id?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sku?: string;
  @ApiProperty()
  @IsNumber()
  unitPrice!: number;
  @ApiProperty()
  @IsNumber()
  total!: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  costPrice?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  discount?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  taxRate?: number;
  @ApiProperty()
  @IsInt()
  @Min(1)
  quantity!: number;
}
export class SaleDto {
  @ApiProperty()
  @Matches(/\S/, { message: '$property is required and cannot be blank' })
  id!: string;
  @ApiProperty()
  @Matches(/\S/, { message: '$property is required and cannot be blank' })
  invoiceNumber!: string;
  @ApiProperty()
  @Matches(/\S/, { message: '$property is required and cannot be blank' })
  storeId!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  customerId?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  customerName?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  customerPhone?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cashierId?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cashierName?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  paymentMethod?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  paymentStatus?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  subtotal?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  discountTotal?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  taxTotal?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  grandTotal?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601()
  date?: string;
  @ApiPropertyOptional({ type: [SaleItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SaleItemDto)
  items?: SaleItemDto[];
}
