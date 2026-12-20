import { IntersectionType } from '@nestjs/swagger';
import { PaginationQueryDto } from './pagination.dto';
import { SearchableDto } from './searchable.dto';
export class SearchablePaginatedDto extends IntersectionType(
  PaginationQueryDto,
  SearchableDto,
) {}
