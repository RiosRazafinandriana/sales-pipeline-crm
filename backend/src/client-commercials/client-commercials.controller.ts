import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import { ClientCommercialsService } from './client-commercials.service';
import {
  CreateCommercialDto,
  ResetCommercialPasswordDto,
  SetCommercialStatusDto,
  UpdateCommercialDto,
} from './dto/commercial.dto';

@Controller('api/client/commerciaux')
@Roles('client')
@UseGuards(RolesGuard)
export class ClientCommercialsController {
  constructor(private readonly service: ClientCommercialsService) {}

  @Get()
  async list(@CurrentUser() user: AuthenticatedUser) {
    return { success: true, data: await this.service.list(user) };
  }

  @Post()
  async create(
    @Body() dto: CreateCommercialDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { success: true, data: await this.service.create(dto, user) };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCommercialDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { success: true, data: await this.service.update(id, dto, user) };
  }

  @Patch(':id/password')
  async resetPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResetCommercialPasswordDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.service.resetPassword(id, dto, user);
    return { success: true };
  }

  @Patch(':id/status')
  async setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetCommercialStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { success: true, data: await this.service.setStatus(id, dto, user) };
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
