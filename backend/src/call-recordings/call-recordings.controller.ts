import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsInt, IsOptional, IsUUID, Min } from 'class-validator';
import { Transform } from 'class-transformer';
import type { UploadedAudioFile } from './uploaded-audio-file.type';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CallRecordingsService } from './call-recordings.service';

class CreateSessionDto {
  @IsUUID() leadId!: string;
}
class AttachRecordingDto {
  @IsOptional() @IsUUID() interactionId?: string;
}
class UploadRecordingDto {
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(0)
  durationSeconds!: number;
}

@Controller('api/commercial/call-recordings')
@UseGuards(RolesGuard)
@Roles('client', 'commercial')
export class CallRecordingsController {
  constructor(private readonly service: CallRecordingsService) {}

  @Post('sessions')
  @Roles('commercial')
  async create(
    @Body() dto: CreateSessionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      data: await this.service.createSession(dto.leadId, user),
    };
  }

  @Post(':id/file')
  @Roles('commercial')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 100 * 1024 * 1024 } }),
  )
  async upload(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: UploadedAudioFile | undefined,
    @Body() dto: UploadRecordingDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      data: await this.service.upload(id, file, dto.durationSeconds, user),
    };
  }

  @Patch(':id/interaction')
  @Roles('commercial')
  async attach(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AttachRecordingDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      data: await this.service.attach(id, dto.interactionId, user),
    };
  }

  @Get('leads/:leadId')
  async list(
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      data: await this.service.listForLead(leadId, user),
    };
  }

  @Delete(':id')
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.service.remove(id, user);
    return { success: true };
  }
}
