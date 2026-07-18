import { Injectable } from '@nestjs/common';
import { ProjectDto } from './dto/project.dto';
import { ProjectsRepository } from './projects.repository';

@Injectable()
export class ProjectsService {
  constructor(private readonly projectsRepository: ProjectsRepository) {}

  async findCurrentClientProjects(clientId: string): Promise<ProjectDto[]> {
    const projects =
      await this.projectsRepository.findActiveByAccountId(clientId);

    return projects.map((project) => new ProjectDto(project));
  }
}
