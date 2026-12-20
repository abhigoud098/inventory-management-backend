import { AppException } from '../common/app.exception';
import { ErrorCode } from '../common/error-codes.enum';
import { Injectable } from '@nestjs/common';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { JwtPayload, UserType } from '@Common';
import { RegisterUserRequestDto, SendCodeRequestType } from './dto';
import { UsersService } from '../users';
import {
  CodeInput,
  OtpContext,
  OtpService,
  SendCodeResponse,
  VerifyCodeResponse,
} from '../otp';
import { OtpTransport, User } from '../generated/prisma/client';

export type ValidAuthResponse = {
  accessToken: string;
  expiresIn: number;
  type: UserType;
};

export type InvalidVerifyCodeResponse = {
  email: VerifyCodeResponse;
  mobile?: VerifyCodeResponse;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
    private readonly otpService: OtpService,
  ) {}

  private async generateJwt(
    payload: JwtPayload,
    options?: JwtSignOptions,
  ): Promise<{ token: string; expiresIn: number }> {
    const token = await this.jwtService.signAsync(payload, options);
    const { iat, exp } = this.jwtService.decode(token);

    return { token, expiresIn: exp - iat };
  }

  async sendCode(
    target: string,
    transport: OtpTransport,
    type: SendCodeRequestType,
  ): Promise<SendCodeResponse> {
    if (type === SendCodeRequestType.Register) {
      if (
        transport === OtpTransport.Email &&
        (await this.usersService.isEmailExist(target))
      ) {
        throw new AppException(ErrorCode.CONFLICT, 'Email already in use', 409);
      }
      if (
        transport === OtpTransport.Mobile &&
        (await this.usersService.isMobileExist(target))
      ) {
        throw new AppException(
          ErrorCode.CONFLICT,
          'Mobile already in use',
          409,
        );
      }

      return await this.otpService.send({
        context: OtpContext.Register,
        target,
        ...(transport === OtpTransport.Email
          ? {
              transport,
              transportParams: {
                username: 'User',
              },
            }
          : { transport }),
      });
    }

    throw new Error('Unknown send code request type found');
  }

  async login(userId: number, type: UserType): Promise<ValidAuthResponse> {
    const { token, expiresIn } = await this.generateJwt({
      sub: userId,
      type,
    });
    return {
      accessToken: token,
      expiresIn,
      type,
    };
  }

  async registerUser(data: RegisterUserRequestDto): Promise<
    | InvalidVerifyCodeResponse
    | ValidAuthResponse
    | {
        verificationRequired: true;
        email: SendCodeResponse;
        mobile?: SendCodeResponse;
      }
  > {
    if (!data.emailVerificationCode) {
      const email = await this.sendCode(
        data.email,
        OtpTransport.Email,
        SendCodeRequestType.Register,
      );
      const mobile = data.mobile
        ? await this.sendCode(
            data.mobile,
            OtpTransport.Mobile,
            SendCodeRequestType.Register,
          )
        : undefined;
      return { verificationRequired: true, email, mobile };
    }
    const codes: CodeInput[] = [
      {
        code: data.emailVerificationCode,
        target: data.email,
        transport: OtpTransport.Email,
      },
    ];
    if (data.mobile)
      codes.push({
        code: data.mobileVerificationCode || '',
        target: data.mobile,
        transport: OtpTransport.Mobile,
      });
    const [verifyEmailOtpResponse, verifyMobileOtpResponse] =
      await this.otpService.verifyAll(codes);
    if (
      !verifyEmailOtpResponse.status ||
      (verifyMobileOtpResponse && !verifyMobileOtpResponse.status)
    ) {
      return {
        email: verifyEmailOtpResponse,
        mobile: verifyMobileOtpResponse || undefined,
      };
    }

    const user = await this.usersService.create({
      firstname: data.firstname,
      lastname: data.lastname,
      email: data.email,
      password: data.password,
      dialCode: data.dialCode,
      mobile: data.mobile,
      country: data.country,
    });
    const { token, expiresIn } = await this.generateJwt({
      sub: user.id,
      type: UserType.User,
    });
    return {
      accessToken: token,
      expiresIn,
      type: UserType.User,
    };
  }

  async forgotPassword(
    email?: string,
    mobile?: string,
  ): Promise<{ email?: SendCodeResponse; mobile?: SendCodeResponse }> {
    return await this.usersService.sendResetPasswordVerificationCode(
      email,
      mobile,
    );
  }

  async resetPassword(
    code: string,
    newPassword: string,
    mobile?: string,
    email?: string,
  ): Promise<User> {
    return await this.usersService.resetPassword(
      code,
      newPassword,
      mobile,
      email,
    );
  }
}
