import {
  Body,
  Controller,
  Delete,
  Get,
  Logger,
  Post,
  Query,
  Res,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { Public } from 'src/auth/public.decorator';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import { SendMailDto } from './dto/send-mail.dto';
import {
  MAX_MAIL_ATTACHMENTS,
  MAX_MAIL_ATTACHMENT_SIZE,
  type UploadedMailAttachment,
  validateMailAttachments,
} from './mail-attachment.util';
import { MailService } from './mail.service';

@Controller('api/commercial/mail')
export class MailController {
  private readonly logger = new Logger(MailController.name);

  constructor(private readonly mailService: MailService) {}

  @UseGuards(RolesGuard)
  @Roles('commercial')
  @Get('account')
  async getAccount(@CurrentUser() user: AuthenticatedUser) {
    const account = await this.mailService.getAccount(user.id);
    return { success: true, data: account };
  }

  @UseGuards(RolesGuard)
  @Roles('commercial')
  @Get('accounts/google/authorize')
  async connectGoogle(@CurrentUser() user: AuthenticatedUser) {
    const authorizationUrl = await this.mailService.getGoogleAuthUrl(user.id);
    return { success: true, data: { authorizationUrl } };
  }

  @Public()
  @Get('callback/google')
  async googleCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') oauthError: string | undefined,
    @Res() res: Response,
  ) {
    try {
      if (oauthError || !code || !state) {
        return res.redirect(this.mailService.getFrontendRedirectUrl('error'));
      }

      await this.mailService.handleGoogleCallback(code, state);
      return res.redirect(this.mailService.getFrontendRedirectUrl('connected'));
    } catch (error) {
      this.logger.error(
        'La connexion du compte Gmail a échoué.',
        error instanceof Error ? error.stack : String(error),
      );
      return res.redirect(this.mailService.getFrontendRedirectUrl('error'));
    }
  }

  @UseGuards(RolesGuard)
  @Roles('commercial')
  @Post('send')
  @UseInterceptors(
    FilesInterceptor('attachments', MAX_MAIL_ATTACHMENTS, {
      limits: {
        files: MAX_MAIL_ATTACHMENTS,
        fileSize: MAX_MAIL_ATTACHMENT_SIZE,
      },
    }),
  )
  async sendMail(
    @Body() dto: SendMailDto,
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFiles() files: UploadedMailAttachment[] = [],
  ) {
    const attachments = validateMailAttachments(files);
    const result = await this.mailService.sendMail(user, dto, attachments);
    return { success: true, data: result };
  }

  @UseGuards(RolesGuard)
  @Roles('commercial')
  @Delete('account')
  async disconnect(@CurrentUser() user: AuthenticatedUser) {
    await this.mailService.disconnect(user.id);
    return { success: true };
  }
}
