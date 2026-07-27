import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { KanbanService } from './kanban.service';
import { RolesGuard } from 'src/auth/roles.guard';
import { Roles } from 'src/auth/roles.decorator';
import { GetLeadsStatusQueryDto } from './dto/get-leads-by-status-query.dto';
import { UpdateLeadsStatusDto } from './dto/update-lead-status-query.dto';

@UseGuards(RolesGuard)
@Roles('commercial')
@Controller('api/commercial/kanban')
export class KanbanController {
  constructor(private readonly kanbanService: KanbanService) {}

  @Get('leads')
  async getLeadsByStatus(@Query() query: GetLeadsStatusQueryDto) {
    const statuses = query.statuses ?? [];
    const data = await this.kanbanService.getLeadsByStatus(
      statuses,
      query.projectId,
      query.search,
    );

    return { success: true, data: data };
  }

  @Patch('lead/:id')
  async updateLeadStatus(
    @Param('id') id: string,
    @Body() body: UpdateLeadsStatusDto,
  ) {
    await this.kanbanService.updateLeadStatus(id, body.newStatus);
    return { success: true, message: 'Statut mis à jour avec succès' };
  }

  @Patch('leads/:idLead/priority')
  async setLeadPriority(
    @Param('idLead', ParseUUIDPipe) idLead: string,
    @Body('priority') priority: boolean,
  ) {
    const updatedLead = await this.kanbanService.setLeadPriority(
      idLead,
      priority,
    );

    return {
      success: true,
      data: updatedLead,
    };
  }
}
