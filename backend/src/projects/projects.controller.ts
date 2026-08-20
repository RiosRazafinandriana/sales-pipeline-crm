import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface';
import { ProjectsService } from './projects.service';
import { UpdateCallingSettingsDto } from './dto/update-calling-settings.dto';

@Controller('api/projects')
@Roles('client', 'commercial')
@UseGuards(RolesGuard)
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  async findMine(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.projectsService.findAccessibleProjects(user.id);
    return { success: true, data };
  }

  @Patch(':projectId/calling-settings')
  @Roles('client')
  async updateCallingSettings(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: UpdateCallingSettingsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.projectsService.updateCallingMode(
      user.id,
      projectId,
      dto.callingMode,
    );
    return { success: true, data };
  }
}
