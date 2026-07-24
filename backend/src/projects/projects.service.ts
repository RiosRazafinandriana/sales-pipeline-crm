import { Injectable } from '@nestjs/common';
import { ProjectDto } from './dto/project.dto';
import { ProjectsRepository } from './projects.repository';

@Injectable()
export class ProjectsService {
  constructor(private readonly projectsRepository: ProjectsRepository) {}

  async findAccessibleProjects(userId: string): Promise<ProjectDto[]> {
    const [ownedProjects, assignedProjects] = await Promise.all([
      this.projectsRepository.findActiveByAccountId(userId),
      this.projectsRepository.findActiveByCommercialId(userId),
    ]);
    const projects = [...ownedProjects, ...assignedProjects]
      .filter(
        (project, index, allProjects) =>
          allProjects.findIndex((candidate) => candidate.id === project.id) ===
          index,
      )
      .sort((left, right) =>
        left.project_name.localeCompare(right.project_name, 'fr'),
      );

    return projects.map((project) => new ProjectDto(project));
  }
}
