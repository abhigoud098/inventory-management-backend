import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { Matches } from 'class-validator';

export function IsValidGstin() {
  return applyDecorators(
    Transform(({ value }) =>
      typeof value === 'string' ? value.trim().toUpperCase() || null : value,
    ),
    Matches(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, {
      message:
        'GSTIN must follow the 15-character format, for example 23AABCU9603R1ZM',
    }),
  );
}
