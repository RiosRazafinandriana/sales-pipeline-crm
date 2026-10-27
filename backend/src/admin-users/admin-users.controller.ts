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
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AdminUsersService } from './admin-users.service';
import {
  CreateAdminClientDto,
  CreateAdminCommercialDto,
  ListAdminUsersQueryDto,
  ResetAdminUserPasswordDto,
  SetAdminUserProjectsDto,
  SetAdminUserStatusDto,
  UpdateAdminUserDto,
} from './dto/admin-user.dto';

@Controller('api/admin/users')
@Roles('admin')
@UseGuards(RolesGuard)
export class AdminUsersController {
  constructor(private readonly service: AdminUsersService) {}

  @Get()
  async list(@Query() query: ListAdminUsersQueryDto) {
    return { success: true, data: await this.service.list(query) };
  }

  @Post('client')
  async createClient(@Body() dto: CreateAdminClientDto) {
    return { success: true, data: await this.service.createClient(dto) };
  }

  @Post('commercial')
  async createCommercial(@Body() dto: CreateAdminCommercialDto) {
    return { success: true, data: await this.service.createCommercial(dto) };
  }

  @Get(':id')
  async detail(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.service.detail(id) };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAdminUserDto,
  ) {
    return { success: true, data: await this.service.update(id, dto) };
  }

  @Patch(':id/password')
  async resetPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResetAdminUserPasswordDto,
  ) {
    await this.service.resetPassword(id, dto);
    return { success: true };
  }

  @Patch(':id/projects')
  async setProjects(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetAdminUserProjectsDto,
  ) {
    return { success: true, data: await this.service.setProjects(id, dto) };
  }

  @Patch(':id/status')
  async setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetAdminUserStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { success: true, data: await this.service.setStatus(id, dto, user) };
  }
}
