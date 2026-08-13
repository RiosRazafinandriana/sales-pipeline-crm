import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Post,
  Delete,
  Patch,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import { UpdateQuoteTemplateDto } from './dto/quote-template.dto';
import { QuoteTemplateService } from './quote-template.service';
import type { UploadedQuoteTemplateAsset } from './quote-template-asset.types';

@Controller('api/commercial/quote-templates')
@Roles('commercial')
@UseGuards(RolesGuard)
export class QuoteTemplateController {
  constructor(private readonly service: QuoteTemplateService) {}

  // récupère le template d'un devis par projet
  @Get(':projectId')
  async findForProject(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.service.findForProject(projectId, user);
    return { success: true, data };
  }

  // modifier le template du devis d'un projet
  @Put(':projectId')
  async saveForProject(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: UpdateQuoteTemplateDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.service.saveForProject(projectId, dto, user);
    return { success: true, data };
  }

  @Get(':projectId/list/all')
  async listForProject(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      data: await this.service.listForProject(projectId, user),
    };
  }

  @Post(':projectId')
  async createForProject(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: UpdateQuoteTemplateDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      data: await this.service.createForProject(projectId, dto, user),
    };
  }

  @Put(':projectId/:templateId')
  async updateForProject(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('templateId', ParseUUIDPipe) templateId: string,
    @Body() dto: UpdateQuoteTemplateDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      data: await this.service.updateForProject(
        projectId,
        templateId,
        dto,
        user,
      ),
    };
  }

  @Patch(':projectId/:templateId/default')
  async setDefault(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('templateId', ParseUUIDPipe) templateId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      data: await this.service.setDefault(projectId, templateId, user),
    };
  }

  @Delete(':projectId/:templateId')
  async remove(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('templateId', ParseUUIDPipe) templateId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.service.remove(projectId, templateId, user);
    return { success: true };
  }

  @Post(':projectId/assets/:kind')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  async uploadAsset(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('kind') kind: string,
    @UploadedFile() file: UploadedQuoteTemplateAsset,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (
      !['logo', 'cover'].includes(kind) ||
      !file ||
      !['image/png', 'image/jpeg'].includes(file.mimetype)
    ) {
      throw new BadRequestException(
        'Utilisez une image PNG ou JPEG de 5 Mo maximum.',
      );
    }
    const template = await this.service.requireForProject(projectId, user);
    const data = await this.service.uploadAsset(
      projectId,
      template.id,
      kind as 'logo' | 'cover',
      file,
      user,
    );
    return { success: true, data };
  }

  @Post(':projectId/:templateId/assets/:kind')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  async uploadTemplateAsset(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('templateId', ParseUUIDPipe) templateId: string,
    @Param('kind') kind: string,
    @UploadedFile() file: UploadedQuoteTemplateAsset,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (
      !['logo', 'cover'].includes(kind) ||
      !file ||
      !['image/png', 'image/jpeg'].includes(file.mimetype)
    ) {
      throw new BadRequestException(
        'Utilisez une image PNG ou JPEG de 5 Mo maximum.',
      );
    }
    return {
      success: true,
      data: await this.service.uploadAsset(
        projectId,
        templateId,
        kind as 'logo' | 'cover',
        file,
        user,
      ),
    };
  }
}
