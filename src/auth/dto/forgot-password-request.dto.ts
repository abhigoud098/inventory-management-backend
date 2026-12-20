import { IsValidEmail } from '../../common/validators/email.validator';
import { IsValidPhone } from '../../common/validators/phone.validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';

export class ForgotPasswordRequestDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsValidPhone()
  mobile?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsValidEmail()
  email?: string;
}
