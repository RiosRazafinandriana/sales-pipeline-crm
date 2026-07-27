import { Injectable, NotFoundException } from '@nestjs/common';
import { KanbanRepository } from './kanban.repository';

@Injectable()
export class KanbanService {
  constructor(private readonly kanbanRepository: KanbanRepository) {}

  async getLeadsByStatus(status: string[], projectId: string, search?: string) {
    const leads = await this.kanbanRepository.getLeadsByStatus(
      status,
      projectId,
      search,
    );

    return leads;
  }

  async updateLeadStatus(idLead: string, newStatus: string) {
    const updatedLead = await this.kanbanRepository.updateLeadStatus(
      idLead,
      newStatus,
    );

    if (!updatedLead) {
      throw new NotFoundException(
        `Le lead avec l'ID "${idLead}" n'existe pas.`,
      );
    }
  }

  async setLeadPriority(idLead: string, priority: boolean) {
    const updatedLead = await this.kanbanRepository.setLeadPriority(
      idLead,
      priority,
    );

    if (!updatedLead) {
      throw new NotFoundException(
        `Le lead avec l'ID "${idLead}" n'existe pas.`,
      );
    }
  }
}
