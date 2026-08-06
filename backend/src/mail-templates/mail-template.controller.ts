import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { File as MulterFile } from 'multer';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import { UpsertMailTemplateDto } from './dto/mail-template.dto';
import { MailTemplateService } from './mail-template.service';

@Controller('api/commercial/mail-templates')
@Roles('commercial')
@UseGuards(RolesGuard)
export class MailTemplateController {
  constructor(private readonly service: MailTemplateService) {}

  @Get(':projectId/:kind')
  async findForProject(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('kind') kind: 'quote' | 'followup',
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (!['quote', 'followup'].includes(kind)) {
      throw new BadRequestException('Type de template invalide.');
    }

    const data = await this.service.findForProject(projectId, kind, user);
    return { success: true, data };
  }

  @Put(':projectId/:kind')
  async saveForProject(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('kind') kind: 'quote' | 'followup',
    @Body() dto: UpsertMailTemplateDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (!['quote', 'followup'].includes(kind)) {
      throw new BadRequestException('Type de template invalide.');
    }

    const data = await this.service.saveForProject(projectId, kind, dto, user);
    return { success: true, data };
  }

  @Post(':projectId/:kind/import')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }))
  async importHtml(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('kind') kind: 'quote' | 'followup',
    @UploadedFile() file: MulterFile | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (!['quote', 'followup'].includes(kind)) {
      throw new BadRequestException('Type de template invalide.');
    }
    if (!file) {
      throw new BadRequestException('Sélectionnez un fichier HTML.');
    }
    const html = file.buffer.toString('utf8');
    const subject = kind === 'quote'
      ? 'Votre proposition commerciale'
      : 'Votre relance commerciale';

    const data = await this.service.saveForProject(
      projectId,
      kind,
      {
        name: file.originalname.replace(/\.html?$/i, '') || 'Modèle importé',
        subject,
        htmlContent: html,
        textContent: '',
      },
      user,
    );
    return { success: true, data };
  }
}
