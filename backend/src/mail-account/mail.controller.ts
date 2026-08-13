import {
  Body,
  Controller,
  Delete,
  Get,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { AssignMailAccountDto } from './dto/assign-mail-account.dto';
import { UnassignMailAccountDto } from './dto/unassign-mail-account.dto';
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
  async getAccount(
    @CurrentUser() user: AuthenticatedUser,
    @Query('projectId') projectId?: string,
  ) {
    const account = await this.mailService.getAccount(user.id, projectId);
    return { success: true, data: account };
  }

  @UseGuards(RolesGuard)
  @Roles('commercial')
  @Get('accounts')
  async getAccounts(
    @CurrentUser() user: AuthenticatedUser,
    @Query('projectId') projectId?: string,
  ) {
    const accounts = await this.mailService.getAccounts(user.id, projectId);
    return { success: true, data: accounts };
  }

  @UseGuards(RolesGuard)
  @Roles('commercial')
  @Patch('accounts/usage')
  async assignAccountUsage(
    @Body() dto: AssignMailAccountDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const accounts = await this.mailService.assignUsage(
      user.id,
      dto.accountId,
      dto.usage,
    );
    return { success: true, data: accounts };
  }

  @UseGuards(RolesGuard)
  @Roles('commercial')
  @Delete('accounts/usage')
  async unassignAccountUsage(
    @Body() dto: UnassignMailAccountDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const accounts = await this.mailService.unassignUsage(user.id, dto.usage);
    return { success: true, data: accounts };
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
    let context: { projectId?: string; destination: 'commercial' | 'client' } =
      {
        destination: 'commercial',
      };
    try {
      if (state) context = await this.mailService.getOAuthContext(state);
      if (oauthError || !code || !state) {
        return res.redirect(
          this.mailService.getFrontendRedirectUrl('error', context),
        );
      }

      const result = await this.mailService.handleGoogleCallback(code, state);
      return res.redirect(
        this.mailService.getFrontendRedirectUrl('connected', result.context),
      );
    } catch (error) {
      this.logger.error(
        'La connexion du compte Gmail a échoué.',
        error instanceof Error ? error.stack : String(error),
      );
      return res.redirect(
        this.mailService.getFrontendRedirectUrl('error', context),
      );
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

  @UseGuards(RolesGuard)
  @Roles('commercial')
  @Delete('accounts/:accountId')
  async disconnectAccount(
    @Param('accountId') accountId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.mailService.disconnect(user.id, accountId);
    return { success: true };
  }
}

@Controller('api/projects/:projectId/mail/accounts')
@UseGuards(RolesGuard)
@Roles('client')
export class ProjectMailAccountsController {
  constructor(private readonly mailService: MailService) {}

  @Get()
  async getConfiguration(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.mailService.getProjectAccounts(projectId, user.id);
    return { success: true, data };
  }

  @Get('google/authorize')
  async connectGoogle(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const authorizationUrl = await this.mailService.getGoogleAuthUrl(user.id, {
      projectId,
      destination: 'client',
    });
    return { success: true, data: { authorizationUrl } };
  }

  @Patch('usage')
  async assignUsage(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: AssignMailAccountDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.mailService.assignProjectUsage(
      projectId,
      user.id,
      dto.accountId,
      dto.usage,
    );
    return { success: true, data };
  }

  @Delete('usage')
  async unassignUsage(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: UnassignMailAccountDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.mailService.unassignProjectUsage(
      projectId,
      user.id,
      dto.usage,
    );
    return { success: true, data };
  }
}
