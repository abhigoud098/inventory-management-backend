import { AppException } from '../../common/app.exception';
import { ErrorCode } from '../../common/error-codes.enum';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable } from '@nestjs/common';
import { Strategy } from 'passport-local';
import { ValidatedUser } from '@Common';
import { LOCAL_AUTH } from '../auth.constants';
import { UsersService } from '../../users';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy, LOCAL_AUTH) {
  constructor(private readonly usersService: UsersService) {
    super({
      usernameField: 'email',
    });
  }

  async validate(email: string, password: string): Promise<ValidatedUser> {
    const user = await this.usersService.validateCredentials(email, password);
    if (user) return user;
    throw new AppException(
      ErrorCode.INVALID_CREDENTIALS,
      'Invalid credentials',
      401,
    );
  }
}
