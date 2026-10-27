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
  SetAdminUserStatusDto,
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

  @Patch(':id/status')
  async setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetAdminUserStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { success: true, data: await this.service.setStatus(id, dto, user) };
  }
}
