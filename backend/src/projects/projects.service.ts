import { ForbiddenException, Injectable } from '@nestjs/common';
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

  async requireAccessibleProject(
    userId: string,
    projectId: string,
  ): Promise<ProjectDto> {
    const project = await this.projectsRepository.findAccessibleById(
      userId,
      projectId,
    );

    if (!project) {
      throw new ForbiddenException("Vous n'avez pas accès à ce projet.");
    }

    return new ProjectDto(project);
  }

  async requireOwnedProject(
    accountId: string,
    projectId: string,
  ): Promise<ProjectDto> {
    const project = await this.projectsRepository.findOwnedById(
      accountId,
      projectId,
    );

    if (!project) {
      throw new ForbiddenException(
        'Seul le compte client propriétaire peut configurer ce projet.',
      );
    }

    return new ProjectDto(project);
  }

  async updateCallingMode(
    accountId: string,
    projectId: string,
    callingMode: 'fake_softphone' | 'browser_recording',
  ): Promise<ProjectDto> {
    await this.requireOwnedProject(accountId, projectId);
    return new ProjectDto(
      await this.projectsRepository.updateCallingMode(projectId, callingMode),
    );
  }
}
