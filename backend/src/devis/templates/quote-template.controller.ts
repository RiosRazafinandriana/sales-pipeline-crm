import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Post,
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

  @Post(':projectId/assets/:kind')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  async uploadAsset(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('kind') kind: string,
    @UploadedFile() file: UploadedQuoteTemplateAsset,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (!['logo', 'cover'].includes(kind) || !file || !['image/png', 'image/jpeg'].includes(file.mimetype)) {
      throw new BadRequestException('Utilisez une image PNG ou JPEG de 5 Mo maximum.');
    }
    const data = await this.service.uploadAsset(projectId, kind as 'logo' | 'cover', file, user);
    return { success: true, data };
  }
}
