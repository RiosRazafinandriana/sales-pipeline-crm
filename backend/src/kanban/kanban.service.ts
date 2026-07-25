import { Injectable } from '@nestjs/common';
import { KanbanRepository } from './kanban.repository';

@Injectable()
export class KanbanService {
    constructor(private readonly kanbanRepository: KanbanRepository){}

    async getLeadsByStatus(status: string[], projectId: string, search?: string){
        const leads = await this.kanbanRepository.getLeadsByStatus(status, projectId, search)

        return leads
    }
}
