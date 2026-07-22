import { Injectable } from '@nestjs/common';
import { ProjectDto } from './dto/project.dto';
import { ProjectsRepository } from './projects.repository';

@Injectable()
export class ProjectsService {
  constructor(private readonly projectsRepository: ProjectsRepository) {}

  async findAccessibleProjects(
    userId: string,
    role?: string,
  ): Promise<ProjectDto[]> {
    const projects =
      role === 'commercial'
        ? await this.projectsRepository.findActiveByCommercialId(userId)
        : await this.projectsRepository.findActiveByAccountId(userId);

    return projects.map((project) => new ProjectDto(project));
  }
}
