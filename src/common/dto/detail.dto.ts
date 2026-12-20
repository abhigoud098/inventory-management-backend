import { ApiProperty } from '@nestjs/swagger';
export class DetailDto {
  @ApiProperty() field!: string;
  @ApiProperty() message!: string;
}
