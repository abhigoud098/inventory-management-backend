import { ApiProperty } from '@nestjs/swagger';
export class SuccessDto<T> {
  @ApiProperty({ enum: [true], example: true }) success!: boolean;
  data!: T;
}
