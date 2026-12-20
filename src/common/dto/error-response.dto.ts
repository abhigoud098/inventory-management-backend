import { ErrorDto } from './error.dto';
import { ApiProperty } from '@nestjs/swagger';
export class ErrorResponseDto {
  @ApiProperty({ enum: [false], example: false }) success!: boolean;
  @ApiProperty() error!: ErrorDto;
}
