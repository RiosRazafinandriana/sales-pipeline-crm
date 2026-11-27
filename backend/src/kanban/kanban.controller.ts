import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  MessageEvent,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { KanbanService } from './kanban.service';
import { RolesGuard } from 'src/auth/roles.guard';
import { Roles } from 'src/auth/roles.decorator';
import { GetLeadsStatusQueryDto } from './dto/get-leads-by-status-query.dto';
import { Column, Transition } from 'src/domain';
import { KanbanRealtimeService } from './kanban-realtime.service';
import { KanbanTransitionService } from './kanban-transition.service';
import { RecordQuoteResponseDto } from './dto/record-quote-response.dto';
import {
  AcquireTreatmentDto,
  ReleaseTreatmentQueryDto,
} from './dto/treatment.dto';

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
    private readonly transitionService: KanbanTransitionService,
    private readonly realtimeService: KanbanRealtimeService,
  ) {}

  @Sse('events')
  async streamEvents(
    @Query('projectId', ParseUUIDPipe) projectId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Observable<MessageEvent>> {
    await this.kanbanService.requireProjectAccess(user.id, projectId);
    return this.realtimeService
      .eventsForProject(projectId)
      .pipe(map((event) => ({ type: 'kanban', data: event })));
  }

  @Get('leads')
  async getLeadsByStatus(
    @Query() query: GetLeadsStatusQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const statuses = query.statuses ?? [];
    const data = await this.kanbanService.getLeadsByStatus(
      user.id,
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
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.kanbanService.requireTreatmentForAction(user.id, payload.idLead);
    return this.transitionService.execute(column, tag_transition, {
      ...payload,
      idCommercial: user.id,
    });
  }

  @Post('leads/:idLead/quote-response')
  async recordQuoteResponse(
    @Param('idLead', ParseUUIDPipe) idLead: string,
    @Body() body: RecordQuoteResponseDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.kanbanService.requireLeadAccess(user.id, idLead);
    const data = await this.transitionService.recordQuoteResponse({
      idLead,
      idQuote: body.quoteId,
      contenu: body.content.trim(),
    });
    return { success: true, data };
  }

  @Patch('leads/:idLead/priority')
  async setLeadPriority(
    @Param('idLead', ParseUUIDPipe) idLead: string,
    @Body('priority') priority: boolean,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.kanbanService.requireLeadAccess(user.id, idLead);
    const updatedLead = await this.kanbanService.setLeadPriority(
      idLead,
      priority,
    );

    return {
      success: true,
      data: updatedLead,
    };
  }

  @Post('leads/:idLead/treatment')
  async acquireTreatment(
    @Param('idLead', ParseUUIDPipe) idLead: string,
    @Body() body: AcquireTreatmentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.kanbanService.acquireTreatment(
      user.id,
      idLead,
      body.mode,
      body.actionId,
    );
    return { success: true, data };
  }

  @Patch('leads/:idLead/treatment/heartbeat')
  async heartbeatTreatment(
    @Param('idLead', ParseUUIDPipe) idLead: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.kanbanService.heartbeatTreatment(user.id, idLead);
    return { success: true, data };
  }

  @Delete('leads/:idLead/treatment')
  async releaseTreatment(
    @Param('idLead', ParseUUIDPipe) idLead: string,
    @Query() query: ReleaseTreatmentQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.kanbanService.releaseTreatment(
      user.id,
      idLead,
      query.mode,
      query.actionId,
    );
    return { success: true, data };
  }
}
