import { IsValidPassword } from '../../common/validators/password.validator';
import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class ChangePasswordRequestDto {
  @ApiProperty()
  @IsString()
  oldPassword: string;

  @ApiProperty()
  @IsValidPassword()
  newPassword: string;
}
