import { IsValidEmail } from '../../common/validators/email.validator';
import { IsValidPhone } from '../../common/validators/phone.validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export enum SendCodeRequestType {
  Register = 'register',
}

export class SendCodeRequestDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsValidPhone()
  mobile?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsValidEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  country?: string;

  @ApiProperty({ enum: SendCodeRequestType })
  @IsEnum(SendCodeRequestType)
  type: SendCodeRequestType;
}
