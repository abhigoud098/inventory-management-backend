import { IsValidEmail } from '../../common/validators/email.validator';
import { IsValidPhone } from '../../common/validators/phone.validator';
import { IsValidPassword } from '../../common/validators/password.validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class ResetPasswordRequestDto {
  @ApiProperty()
  @IsString()
  code: string;

  @ApiProperty()
  @IsValidPassword()
  newPassword: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsValidPhone()
  mobile?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsValidEmail()
  email?: string;
}
