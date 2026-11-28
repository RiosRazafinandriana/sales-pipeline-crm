import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AdminProjectsService } from './admin-projects.service';
import {
  CreateAdminProjectDto,
  ListAdminProjectsQueryDto,
  SetAdminProjectCommercialsDto,
  SetAdminProjectStatusDto,
  UpdateAdminProjectDto,
} from './dto/admin-project.dto';

@Controller('api/admin/projects')
@Roles('admin')
@UseGuards(RolesGuard)
export class AdminProjectsController {
  constructor(private readonly service: AdminProjectsService) {}

  @Get()
  async list(@Query() query: ListAdminProjectsQueryDto) {
    return { success: true, data: await this.service.list(query) };
  }

  // retourne les comptes clients actifs pour les associer à un projet lors de la création/mise à jour de ce dernier
  @Get('options')
  async options() {
    return { success: true, data: await this.service.options() };
  }

  @Get(':id/commercials')
  async commercialOptions(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.service.commercialOptions(id) };
  }

  @Patch(':id/commercials')
  async setCommercials(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetAdminProjectCommercialsDto,
  ) {
    return { success: true, data: await this.service.setCommercials(id, dto) };
  }

  @Get(':id')
  async detail(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.service.detail(id) };
  }

  @Get(':id/archive-impact')
  async archiveImpact(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.service.archiveImpact(id) };
  }

  @Post()
  async create(@Body() dto: CreateAdminProjectDto) {
    return { success: true, data: await this.service.create(dto) };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAdminProjectDto,
  ) {
    return { success: true, data: await this.service.update(id, dto) };
  }

  @Patch(':id/status')
  async setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetAdminProjectStatusDto,
  ) {
    return { success: true, data: await this.service.setStatus(id, dto) };
  }
}
