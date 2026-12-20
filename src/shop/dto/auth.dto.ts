import { IsValidEmail } from '../../common/validators/email.validator';
import { IsValidPhone } from '../../common/validators/phone.validator';
import { IsValidPin } from '../../common/validators/pin.validator';
import { IsValidPassword } from '../../common/validators/password.validator';
import { IsValidGstin } from '../../common/validators/gstin.validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches } from 'class-validator';
export class LoginDto {
  @ApiProperty()
  @Matches(/\S/, { message: '$property is required and cannot be blank' })
  identifier!: string;
  @ApiProperty()
  @Matches(/\S/, { message: '$property is required and cannot be blank' })
  password!: string;
}
export class StaffLoginDto {
  @ApiProperty()
  @Matches(/\S/, { message: '$property is required and cannot be blank' })
  staffId!: string;
  @ApiProperty()
  @IsValidPin()
  pin!: string;
}
export class ResetDto {
  @ApiProperty()
  @Matches(/\S/, { message: '$property is required and cannot be blank' })
  identifier!: string;
  @ApiProperty()
  @IsValidPin()
  pin!: string;
  @ApiProperty()
  @IsValidPassword('shop')
  newPassword!: string;
}
export class RegisterDto {
  @ApiProperty()
  @Matches(/\S/, { message: '$property is required and cannot be blank' })
  name!: string;
  @ApiProperty()
  @IsValidEmail(true)
  email!: string;
  @ApiProperty()
  @IsValidPhone('shop')
  phone!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  countryCode?: string;
  @ApiProperty()
  @IsValidPin()
  pin!: string;
  @ApiProperty()
  @IsValidPassword('shop')
  password!: string;
  @ApiProperty()
  @Matches(/\S/, { message: '$property is required and cannot be blank' })
  shopName!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsValidGstin()
  gstin?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  storeName?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  tagline?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  currency?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  currencyCode?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  invoicePrefix?: string;
}
