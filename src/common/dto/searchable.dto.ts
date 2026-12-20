import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class SearchableDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;
}
