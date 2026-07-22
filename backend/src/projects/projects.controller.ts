import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface';
import { ProjectsService } from './projects.service';

@Controller('api/projects')
@Roles('client', 'commercial')
@UseGuards(RolesGuard)
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  async findMine(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.projectsService.findAccessibleProjects(
      user.id,
      user.role,
    );
    return { success: true, data };
  }
}
