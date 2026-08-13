import { IsIn, IsUUID } from 'class-validator';
import { MAIL_ACCOUNT_USAGES, type MailAccountUsage } from '../mail.repository';

export class AssignMailAccountDto {
  @IsUUID()
  accountId!: string;

  @IsIn(MAIL_ACCOUNT_USAGES)
  usage!: MailAccountUsage;
}
