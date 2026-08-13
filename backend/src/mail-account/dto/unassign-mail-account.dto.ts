import { IsIn } from 'class-validator';
import { MAIL_ACCOUNT_USAGES, type MailAccountUsage } from '../mail.repository';

export class UnassignMailAccountDto {
  @IsIn(MAIL_ACCOUNT_USAGES)
  usage!: MailAccountUsage;
}
