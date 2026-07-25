import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { KanbanService } from './kanban.service';
import { RolesGuard } from 'src/auth/roles.guard';
import { Roles } from 'src/auth/roles.decorator';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { LeadLifecycleService } from 'src/domain/state/lead-lifecycle.service';
import { GetLeadsStatusQueryDto } from './dto/get-leads-by-status-query.dto';
import { UpdateLeadsStatusDto } from './dto/update-lead-status-query.dto';

@UseGuards(RolesGuard)
@Roles('commercial')
@Controller('api/commercial/kanban')
export class KanbanController {
  constructor(
    private readonly kanbanService: KanbanService,
    private readonly leadLifecycle: LeadLifecycleService,
  ) {}

  @Get('leads')
  async getLeadsByStatus(@Query() query: GetLeadsStatusQueryDto ) {
    const statuses = query.statuses ?? []
    const data = await this.kanbanService.getLeadsByStatus(statuses, query.projectId, query.search)

    return { success: true, data: data };
  }

  // Le déplacement d'une carte est une mutation d'état : elle passe par
  // l'orchestrateur (validation de la transition + trace d'audit), jamais par un
  // update direct. La lecture (getLeadsByStatus) reste au kanban.
  @Put('lead/:id')
  async updateLeadStatus(
    @Param('id') id: string,
    @Body() body: UpdateLeadsStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.leadLifecycle.changeLeadStatus(id, body.newStatus, user);
    return { success: true, message: 'Statut mis à jour avec succès' };
  }
}
