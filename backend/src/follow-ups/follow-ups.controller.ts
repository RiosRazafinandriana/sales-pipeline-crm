import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import {
  MAX_MAIL_ATTACHMENTS,
  MAX_MAIL_ATTACHMENT_SIZE,
  type UploadedMailAttachment,
  validateMailAttachments,
} from 'src/mail-account/mail-attachment.util';
import {
  ListFollowUpsQueryDto,
  PostponeFollowUpDto,
  SaveFollowUpPolicyDto,
  SendFollowUpDto,
  SkipFollowUpDto,
} from './dto/follow-up.dto';
import { FollowUpsService } from './follow-ups.service';

@Controller('api/commercial')
@UseGuards(RolesGuard)
export class FollowUpsController {
  constructor(private readonly service: FollowUpsService) {}

  @Get('projects/:projectId/follow-ups/policy')
  @Roles('client', 'commercial')
  async getPolicy(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      data: await this.service.getPolicy(projectId, user),
    };
  }

  @Put('projects/:projectId/follow-ups/policy')
  @Roles('client', 'commercial')
  async savePolicy(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: SaveFollowUpPolicyDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      data: await this.service.savePolicy(projectId, dto, user),
    };
  }

  @Get('follow-ups')
  @Roles('commercial')
  async list(
    @Query() query: ListFollowUpsQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      data: await this.service.list(query.projectId, query.status, user),
    };
  }

  @Post('follow-ups/:id/send')
  @Roles('commercial')
  @UseInterceptors(
    FilesInterceptor('attachments', MAX_MAIL_ATTACHMENTS, {
      limits: {
        files: MAX_MAIL_ATTACHMENTS,
        fileSize: MAX_MAIL_ATTACHMENT_SIZE,
      },
    }),
  )
  async send(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendFollowUpDto,
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFiles() files: UploadedMailAttachment[] = [],
  ) {
    const attachments = validateMailAttachments(files);
    return {
      success: true,
      data: await this.service.send(id, dto, attachments, user),
    };
  }

  @Patch('follow-ups/:id/postpone')
  @Roles('commercial')
  async postpone(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PostponeFollowUpDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.postpone(id, dto, user);
  }

  @Patch('follow-ups/:id/skip')
  @Roles('commercial')
  async skip(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SkipFollowUpDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.skip(id, dto, user);
  }
}
