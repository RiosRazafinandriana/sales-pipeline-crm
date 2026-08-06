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
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import { AppointmentsService } from './appointments.service';
import {
  CreateAppointmentDto,
  SetAppointmentStatusDto,
  UpdateAppointmentDto,
} from './dto/appointment.dto';

@Controller('api/commercial/appointments')
@UseGuards(RolesGuard)
@Roles('commercial')
export class AppointmentsController {
  constructor(private readonly service: AppointmentsService) {}

  @Post()
  async create(
    @Body() dto: CreateAppointmentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { success: true, data: await this.service.create(dto, user) };
  }

  @Get()
  async list(
    @Query('projectId', ParseUUIDPipe) projectId: string,
    @Query('from') from: string,
    @Query('to') to: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return {
      success: true,
      data: await this.service.list(projectId, from, to, user),
    };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAppointmentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { success: true, data: await this.service.update(id, dto, user) };
  }

  @Patch(':id/status')
  async setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetAppointmentStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { success: true, data: await this.service.setStatus(id, dto, user) };
  }
}
