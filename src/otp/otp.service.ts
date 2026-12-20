import { randomInt } from 'node:crypto';
import dayjs from 'dayjs';
import {
  Inject,
  Injectable,
  HttpException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { otpConfigFactory } from '@Config';
import { UtilsService } from '@Common';
import { PrismaService } from '../prisma';
import { Otp, OtpTransport, Prisma } from '../generated/prisma/client';
import {
  MailService,
  RegisterVerificationCodeMailTemplate,
  ResetPasswordVerificationCodeMailTemplate,
} from '../mail';
import { SmsService } from '../sms';

export type SendCodeResponse = {
  sentAt: Date;
  timeout: number;
  attempt: number;
  maxAttempt: number;
};

export type CodeInput = {
  code: string;
  target: string;
  transport: OtpTransport;
};
type VerifyOptions = {
  maxRetries?: number;
  timeout?: number;
  blockTimeout?: number;
};

export type VerifyCodeResponse = {
  status: boolean;
  retries: number;
  maxRetries: number;
};

export enum OtpContext {
  Register = 'register',
  ResetPassword = 'reset_password',
}

type OtpSmsParams = {
  text: string;
};

type OtpMailParams = {
  subject: string;
  template: OtpMailTemplate;
};

type OtpTransportPayload = { context: OtpContext } & (
  | {
      transport: typeof OtpTransport.Email;
      transportParams: { username: string };
    }
  | {
      transport: typeof OtpTransport.Mobile;
    }
);

type OtpMailTemplate =
  | RegisterVerificationCodeMailTemplate
  | ResetPasswordVerificationCodeMailTemplate;

@Injectable()
export class OtpService {
  constructor(
    @Inject(otpConfigFactory.KEY)
    private readonly config: ConfigType<typeof otpConfigFactory>,
    private readonly prisma: PrismaService,
    private readonly utilsService: UtilsService,
    private readonly mailService: MailService,
    private readonly smsService: SmsService,
  ) {}

  private blockError(blockTimeout: number): Error {
    const duration = this.utilsService.msToHuman(blockTimeout, {
      maxUnit: 'hour',
    });
    return new HttpException(
      'Verification temporarily blocked for ' + duration,
      429,
    );
  }

  private generateCode(length: number): string {
    if (!this.utilsService.isProduction()) return this.config.default;
    return randomInt(1, 10 ** length)
      .toString()
      .padStart(length, '0');
  }

  private isBlockTimeout(lastSentAt: Date, blockTimeout: number): boolean {
    return dayjs().isAfter(dayjs(lastSentAt).add(blockTimeout, 'ms'));
  }

  private isTimeout(lastSentAt: Date, timeout: number): boolean {
    return dayjs().isAfter(dayjs(lastSentAt).add(timeout, 'ms'));
  }

  private async find(
    target: string,
    transport: OtpTransport,
  ): Promise<Otp | null> {
    return await this.prisma.otp.findUnique({
      where: {
        transport_target: {
          transport,
          target: target.toLowerCase(), // Can be email address as well
        },
      },
    });
  }

  private async update(
    target: string,
    transport: OtpTransport,
    data: Prisma.OtpUpdateInput,
  ): Promise<Otp> {
    return await this.prisma.otp.update({
      data,
      where: {
        transport_target: {
          transport,
          target: target.toLowerCase(),
        },
      },
    });
  }

  private sendSMS(target: string, params: OtpSmsParams): void {
    this.smsService.send(target, params.text).catch((err) => err);
  }

  private async sendEmail(
    target: string,
    params: OtpMailParams,
  ): Promise<void> {
    if (
      !this.mailService.hasResend &&
      params.template.name === 'register-verification-code'
    ) {
      throw new ServiceUnavailableException('Email delivery is not configured');
    }
    await this.mailService.send({
      to: target,
      subject: params.subject,
      mailBodyOrTemplate: params.template,
    });
  }

  private getContextMailParams(args: {
    context: OtpContext;
    code: string;
    timeout: number;
    username: string;
  }): OtpMailParams {
    const data = {
      username: args.username,
      code: args.code,
      expirationTime: this.utilsService.msToHuman(args.timeout),
    };

    switch (args.context) {
      case OtpContext.Register:
        return {
          subject: 'Sign up verification code',
          template: {
            name: 'register-verification-code',
            data,
          },
        };
      case OtpContext.ResetPassword:
        return {
          subject: 'Reset password verification code',
          template: {
            name: 'reset-password-verification-code',
            data,
          },
        };
      default:
        throw new Error('Unknown otp context found');
    }
  }

  private getContextSmsParams(args: {
    context: OtpContext;
    code: string;
    timeout: number;
  }): OtpSmsParams {
    switch (args.context) {
      case OtpContext.Register:
        return {
          text: `Your one time verification code is ${args.code} to register, Please do not share this code to anyone. This verification code will be expired after ${this.utilsService.msToHuman(args.timeout)}`,
        };
      case OtpContext.ResetPassword:
        return {
          text: `Your one time verification code is ${args.code} to reset password, Please do not share this code to anyone. This verification code will be expired after ${this.utilsService.msToHuman(args.timeout)}`,
        };
      default:
        throw new Error('Unknown otp context found');
    }
  }

  private async sendCodeOnTarget(
    args: {
      target: string;
      code: string;
      timeout: number;
    } & OtpTransportPayload,
  ): Promise<void> {
    if (args.transport === OtpTransport.Mobile) {
      return this.sendSMS(
        args.target,
        this.getContextSmsParams({
          context: args.context,
          code: args.code,
          timeout: args.timeout,
        }),
      );
    }

    if (args.transport === OtpTransport.Email) {
      return this.sendEmail(
        args.target,
        this.getContextMailParams({
          context: args.context,
          code: args.code,
          timeout: args.timeout,
          username: args.transportParams.username,
        }),
      );
    }
  }

  async send(
    args: { target: string } & OtpTransportPayload,
    overrides?: {
      length?: number;
      maxAttempt?: number;
      timeout?: number;
      blockTimeout?: number;
    },
  ): Promise<SendCodeResponse> {
    const config = {
      ...this.config,
      length: overrides?.length || this.config.length,
      maxAttempt: overrides?.maxAttempt || this.config.maxAttempt,
      timeout: overrides?.timeout || this.config.timeout,
      blockTimeout: overrides?.blockTimeout || this.config.blockTimeout,
    };

    let otp = await this.find(args.target, args.transport);

    if (!otp) {
      const code = this.generateCode(config.length);
      otp = await this.prisma.otp.create({
        data: {
          code,
          lastSentAt: new Date(),
          target: args.target.toLowerCase(),
          transport: args.transport,
        },
      });
    } else {
      const isBlockTimeout = this.isBlockTimeout(
        otp.lastSentAt,
        config.blockTimeout,
      );

      if (otp.blocked && !isBlockTimeout) {
        throw this.blockError(config.blockTimeout);
      }

      if (
        !this.isTimeout(otp.lastSentAt, config.timeout) &&
        !otp.lastCodeVerified
      ) {
        throw new HttpException(
          'Wait until the current verification code expires',
          429,
        );
      }

      if (isBlockTimeout || otp.lastCodeVerified) {
        otp.attempt = 0;
      }

      if (config.maxAttempt - otp.attempt === 0) {
        await this.update(args.target, args.transport, { blocked: true });
        throw this.blockError(config.blockTimeout);
      }

      const code = this.generateCode(config.length);
      otp = await this.update(args.target, args.transport, {
        code,
        lastSentAt: new Date(),
        attempt: otp.attempt + 1,
        retries: 0,
        blocked: false,
        lastCodeVerified: false,
      });
    }

    try {
      if (this.utilsService.isProduction())
        await this.sendCodeOnTarget({
          ...args,
          code: otp.code,
          timeout: config.timeout,
        });
    } catch {
      await this.prisma.otp.deleteMany({
        where: {
          transport: otp.transport,
          target: otp.target,
          lastSentAt: otp.lastSentAt,
          code: otp.code,
        },
      });
      throw new ServiceUnavailableException(
        'Verification code delivery failed',
      );
    }

    return {
      sentAt: otp.lastSentAt,
      timeout: config.timeout,
      attempt: otp.attempt,
      maxAttempt: config.maxAttempt,
    };
  }

  async verify(
    code: string,
    target: string,
    transport: OtpTransport,
    overrides?: VerifyOptions,
  ): Promise<VerifyCodeResponse> {
    const [result] = await this.verifyAll(
      [{ code, target, transport }],
      overrides,
    );
    return result;
  }

  async verifyAll(
    inputs: CodeInput[],
    overrides?: VerifyOptions,
  ): Promise<VerifyCodeResponse[]> {
    const checks = await Promise.all(
      inputs.map((input) => this.checkCode(input, overrides)),
    );
    const results = checks.map((check) => check.result);
    if (results.some((result) => !result.status)) return results;

    // Consume both codes together so a typo in one does not invalidate the other.
    await this.prisma.$transaction(async (tx) => {
      for (const { otp } of checks) {
        const consumed = await tx.otp.updateMany({
          where: {
            target: otp.target,
            transport: otp.transport,
            code: otp.code,
            lastSentAt: otp.lastSentAt,
            blocked: false,
            lastCodeVerified: false,
          },
          data: { lastCodeVerified: true },
        });
        if (!consumed.count)
          throw new UnprocessableEntityException(
            'Invalid or expired verification code',
          );
      }
    });
    return results;
  }

  private async checkCode(
    { code, target, transport }: CodeInput,
    overrides?: VerifyOptions,
  ) {
    const config = {
      ...this.config,
      maxRetries: overrides?.maxRetries || this.config.maxRetries,
      timeout: overrides?.timeout || this.config.timeout,
      blockTimeout: overrides?.blockTimeout || this.config.blockTimeout,
    };

    let otp = await this.find(target, transport);

    if (
      !otp ||
      otp.lastCodeVerified ||
      (this.utilsService.isProduction() && otp.code === this.config.default) ||
      this.isTimeout(otp.lastSentAt, config.timeout)
    ) {
      throw new UnprocessableEntityException(
        'Invalid or expired verification code',
      );
    }
    if (otp.blocked) throw this.blockError(config.blockTimeout);

    const isMatched = code === otp.code;

    if (!isMatched) {
      otp.retries += 1;

      otp = await this.update(target, transport, {
        retries: otp.retries,
        blocked: config.maxRetries - otp.retries === 0,
      });
    }
    return {
      otp,
      result: {
        status: isMatched,
        retries: otp.retries,
        maxRetries: config.maxRetries,
      },
    };
  }
}
