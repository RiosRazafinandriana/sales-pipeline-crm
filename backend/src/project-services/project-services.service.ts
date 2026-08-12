import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { ProjectsService } from 'src/projects/projects.service';
import type { CreateProjectServiceDto, UpdateProjectServiceDto } from './dto/project-service.dto';
import { ProjectServicesRepository, type ProjectServiceRecord } from './project-services.repository';

@Injectable()
export class ProjectServicesService {
  constructor(
    private readonly repository: ProjectServicesRepository,
    private readonly projects: ProjectsService,
  ) {}

  async list(projectId: string, user: AuthenticatedUser) {
    await this.guard(projectId, user);
    return (await this.repository.list(projectId)).map(this.view);
  }

  async create(projectId: string, dto: CreateProjectServiceDto, user: AuthenticatedUser) {
    await this.guard(projectId, user);
    return this.view(await this.repository.create(projectId, this.payload(dto, user.id)));
  }

  async update(projectId: string, id: string, dto: UpdateProjectServiceDto, user: AuthenticatedUser) {
    await this.guard(projectId, user);
    const item = await this.repository.update(projectId, id, this.payload(dto, user.id));
    if (!item) throw new NotFoundException('Prestation introuvable.');
    return this.view(item);
  }

  async remove(projectId: string, id: string, user: AuthenticatedUser) {
    await this.guard(projectId, user);
    if (!(await this.repository.remove(projectId, id))) throw new NotFoundException('Prestation introuvable.');
  }

  private guard(projectId: string, user: AuthenticatedUser) {
    return this.projects.requireAccessibleProject(user.id, projectId);
  }

  private payload(dto: CreateProjectServiceDto | UpdateProjectServiceDto, userId: string) {
    return {
      ...(dto.name !== undefined && { name: dto.name.trim() }),
      ...(dto.description !== undefined && { description: dto.description.trim() || null }),
      ...(dto.unitPriceHt !== undefined && { unit_price_ht: dto.unitPriceHt }),
      ...(dto.currency !== undefined && { currency: dto.currency.toUpperCase() }),
      ...(dto.isActive !== undefined && { is_active: dto.isActive }),
      updated_by: userId,
      updated_at: new Date().toISOString(),
      ...('name' in dto && { created_by: userId }),
    };
  }

  private view(item: ProjectServiceRecord) {
    return {
      id: item.id,
      projectId: item.project_id,
      name: item.name,
      description: item.description ?? '',
      unitPriceHt: Number(item.unit_price_ht),
      currency: item.currency,
      isActive: item.is_active,
      createdAt: item.created_at,
      updatedAt: item.updated_at,
    };
  }
}