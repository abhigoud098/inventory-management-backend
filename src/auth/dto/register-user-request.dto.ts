import { IsValidEmail } from '../../common/validators/email.validator';
import { IsValidPhone } from '../../common/validators/phone.validator';
import { IsValidPassword } from '../../common/validators/password.validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class RegisterUserRequestDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  firstname: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  lastname: string;

  @ApiProperty()
  @IsValidEmail()
  email: string;

  @ApiProperty()
  @IsValidPassword()
  password: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  dialCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsValidPhone()
  mobile?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  country: string;

  @ApiPropertyOptional({
    description:
      'Omit to request an email OTP. Submit the same form with the code to finish registration.',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  emailVerificationCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  mobileVerificationCode?: string;
}
