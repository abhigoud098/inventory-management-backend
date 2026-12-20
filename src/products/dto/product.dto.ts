import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNumber,
  IsOptional,
  IsInt,
  Matches,
  IsBoolean,
  IsObject,
} from 'class-validator';

import { PartialType } from '@nestjs/swagger';
export class SearchQuery extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  categoryId?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;
}
export class ProductDto {
  @ApiProperty()
  @Matches(/\S/, { message: '$property is required and cannot be blank' })
  name!: string;
  @ApiProperty()
  @Matches(/\S/, { message: '$property is required and cannot be blank' })
  sku!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  barcode?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  categoryId?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  brand?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  image?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  unit?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  supplierId?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  location?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  purchasePrice?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  sellingPrice?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  mrp?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  taxRate?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  avgDailySales?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  stock?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  minStock?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  reorderQuantity?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  hasVariants?: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  hasBatches?: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  storeStocks?: Record<string, number>;
}
export class CreateProductDto extends ProductDto {
  @ApiProperty()
  @Matches(/\S/, { message: '$property is required and cannot be blank' })
  id!: string;
}
export class UpdateProductDto extends PartialType(ProductDto) {}
export const productSelect = {
  id: true,
  name: true,
  sku: true,
  barcode: true,
  categoryId: true,
  brand: true,
  description: true,
  image: true,
  purchasePrice: true,
  sellingPrice: true,
  mrp: true,
  taxRate: true,
  stock: true,
  minStock: true,
  reorderQuantity: true,
  unit: true,
  supplierId: true,
  location: true,
  hasVariants: true,
  hasBatches: true,
  status: true,
  avgDailySales: true,
  storeStocks: true,
  createdAt: true,
  updatedAt: true,
  category: true,
  supplier: true,
} as const;
export class ProductResponseDto {
  @ApiProperty({ type: 'string', nullable: false }) id!: string;
  @ApiProperty({ type: 'string', nullable: false }) name!: string;
  @ApiProperty({ type: 'string', nullable: false }) sku!: string;
  @ApiProperty({ type: 'string', nullable: true }) barcode!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) categoryId!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) brand!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) description!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) image!: string | null;
  @ApiProperty({ type: 'string', nullable: false }) purchasePrice!: string;
  @ApiProperty({ type: 'string', nullable: false }) sellingPrice!: string;
  @ApiProperty({ type: 'string', nullable: false }) mrp!: string;
  @ApiProperty({ type: 'number', nullable: false }) taxRate!: number;
  @ApiProperty({ type: 'number', nullable: false }) stock!: number;
  @ApiProperty({ type: 'number', nullable: false }) minStock!: number;
  @ApiProperty({ type: 'number', nullable: false }) reorderQuantity!: number;
  @ApiProperty({ type: 'string', nullable: false }) unit!: string;
  @ApiProperty({ type: 'string', nullable: true }) supplierId!: string | null;
  @ApiProperty({ type: 'string', nullable: true }) location!: string | null;
  @ApiProperty({ type: 'boolean', nullable: false }) hasVariants!: boolean;
  @ApiProperty({ type: 'boolean', nullable: false }) hasBatches!: boolean;
  @ApiProperty({ type: 'string', nullable: false }) status!: string;
  @ApiProperty({ type: 'number', nullable: false }) avgDailySales!: number;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  storeStocks!: object | null;
  @ApiProperty({ type: 'string', nullable: false, format: 'date-time' })
  createdAt!: string;
  @ApiProperty({ type: 'string', nullable: false, format: 'date-time' })
  updatedAt!: string;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  category!: object | null;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  supplier!: object | null;
}
