import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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

  @Get('options')
  async options() {
    return { success: true, data: await this.service.options() };
  }

  @Get(':id')
  async detail(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.service.detail(id) };
  }

  @Post()
  async create(@Body() dto: CreateAdminProjectDto) {
    return { success: true, data: await this.service.create(dto) };
  }
}
