import type { Resend } from 'resend';
import path from 'node:path';
import pug from 'pug';
import nodemailer from 'nodemailer';
import { Queue } from 'bullmq';
import { SentMessageInfo } from 'nodemailer/lib/smtp-transport';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import {
  appConfigFactory,
  mailConfigFactory,
  mailQueueConfigFactory,
} from '@Config';
import { MAIL_QUEUE } from './mail.constants';
import { MailTemplate } from './mail.types';

export type SendMessagePayload = {
  to: string;
  subject: string;
  mailBodyOrTemplate: string | MailTemplate;
  attachments?: string[];
  replyTo?: string;
};

@Injectable()
export class MailService {
  transporter;
  private resend?: Resend;

  get hasResend(): boolean {
    return !!this.config.resendApiKey;
  }

  constructor(
    @Inject(mailConfigFactory.KEY)
    private readonly config: ConfigType<typeof mailConfigFactory>,
    @Inject(appConfigFactory.KEY)
    private readonly appConfig: ConfigType<typeof appConfigFactory>,
    @Inject(mailQueueConfigFactory.KEY)
    private readonly queueConfig: ConfigType<typeof mailQueueConfigFactory>,
    @InjectQueue(MAIL_QUEUE)
    private readonly mailQueue: Queue<SendMessagePayload, SentMessageInfo>,
  ) {
    this.transporter = nodemailer.createTransport({
      name: this.appConfig.domain,
      host: this.config.host,
      port: this.config.port,
      auth: {
        user: this.config.auth.user,
        pass: this.config.auth.pass,
      },
    });
  }

  configureMessage = (
    to: string,
    subject: string,
    mailBody: string,
    attachments?: string[],
    replyTo?: string,
  ) => {
    const messageConfiguration: Record<string, unknown> = {
      from: this.config.sender,
      to,
      subject,
      html: mailBody,
      attachments: attachments ? attachments : [],
    };

    if (replyTo) {
      messageConfiguration.replyTo = replyTo;
    }

    return messageConfiguration;
  };

  async renderTemplate(template: MailTemplate) {
    return await pug.renderFile(
      path.resolve('templates', 'mail', `${template.name}.pug`),
      'data' in template ? template.data : {},
    );
  }

  async send(mailPayload: SendMessagePayload): Promise<void> {
    if (
      this.config.resendApiKey &&
      typeof mailPayload.mailBodyOrTemplate !== 'string'
    ) {
      if (!this.resend) {
        const { Resend } = await import('resend');
        this.resend = new Resend(this.config.resendApiKey);
      }
      const { error } = await this.resend.emails.send({
        from: this.config.resendFrom,
        to: mailPayload.to,
        subject: mailPayload.subject,
        html: await this.renderTemplate(mailPayload.mailBodyOrTemplate),
      });
      if (error) throw new Error('Resend rejected verification email');
      return;
    }
    await this.mailQueue.add('send', mailPayload, this.queueConfig.options);
  }
}
