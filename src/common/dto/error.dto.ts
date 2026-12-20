import { ErrorCode } from '../error-codes.enum';
import { DetailDto } from './detail.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
export class ErrorDto {
  @ApiProperty({ enum: ErrorCode }) code!: ErrorCode;
  @ApiProperty() message!: string;
  @ApiPropertyOptional({ type: [DetailDto] }) details?: DetailDto[];
}
