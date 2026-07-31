import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { KanbanService } from './kanban.service';
import { RolesGuard } from 'src/auth/roles.guard';
import { Roles } from 'src/auth/roles.decorator';
import { GetLeadsStatusQueryDto } from './dto/get-leads-by-status-query.dto';
import { ColumnResolver } from './columns/column.resolver';
import { Column, Transition } from './kanban.constants';

// Instanciés une fois : les paramètres d'URL sont typés Column/Transition, mais
// le type s'efface à l'exécution — sans ces pipes, n'importe quelle chaîne passe.
const COLUMN_PARAM = new ParseEnumPipe(Column, {
  exceptionFactory: () =>
    new BadRequestException(
      `Colonne inconnue. Attendu : ${Object.values(Column).join(', ')}`,
    ),
});

const TRANSITION_PARAM = new ParseEnumPipe(Transition, {
  exceptionFactory: () =>
    new BadRequestException(
      `Transition inconnue. Attendu : ${Object.values(Transition).join(', ')}`,
    ),
});

@UseGuards(RolesGuard)
@Roles('commercial')
@Controller('api/commercial/kanban')
export class KanbanController {
  constructor(
    private readonly kanbanService: KanbanService,
    private readonly columnResolver: ColumnResolver
  ) {}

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

  @Patch('lead/:column/:tag_transition')
  async updateLeadStatus(
    @Param('column', COLUMN_PARAM) column: Column, // colonne de départ
    @Param('tag_transition', TRANSITION_PARAM) tag_transition: Transition, // direction de la transition
    @Body() payload: Record<string, any>, // payload de la transition
  ) {
      const targetService = this.columnResolver.getService(column)
      return targetService.process(tag_transition, payload)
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
