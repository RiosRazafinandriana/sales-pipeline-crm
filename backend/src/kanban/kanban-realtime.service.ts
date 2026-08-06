import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { interval, map, merge, Observable, Subject, filter } from 'rxjs';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';

export type KanbanRealtimeEvent = {
  entity: 'lead' | 'interaction' | 'quote' | 'appointment';
  operation: 'insert' | 'update' | 'delete';
  projectId: string;
  leadId: string;
  previousStatus: string | null;
  nextStatus: string | null;
  version: number;
  occurredAt: string;
};

type KanbanStreamEvent =
  | { kind: 'change'; event: KanbanRealtimeEvent }
  | { kind: 'heartbeat'; occurredAt: string };

@Injectable()
export class KanbanRealtimeService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KanbanRealtimeService.name);
  private readonly changes = new Subject<KanbanRealtimeEvent>();
  private channel?: RealtimeChannel;

  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  onModuleInit() {
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (serviceRoleKey) {
      this.supabase.realtime.setAuth(serviceRoleKey);
    }

    this.channel = this.supabase
      .channel('kanban-events', { config: { private: true } })
      .on('broadcast', { event: 'kanban.changed' }, ({ payload }) => {
        if (this.isKanbanEvent(payload)) {
          this.changes.next(payload);
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          this.logger.log('Canal temps réel Kanban connecté.');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          this.logger.warn(`Canal temps réel Kanban: ${status}`);
        }
      });
  }

  async onModuleDestroy() {
    this.changes.complete();
    if (this.channel) {
      await this.supabase.removeChannel(this.channel);
    }
  }

  eventsForProject(projectId: string): Observable<KanbanStreamEvent> {
    const changes = this.changes.pipe(
      filter((event) => event.projectId === projectId),
      map((event) => ({ kind: 'change' as const, event })),
    );
    const heartbeat = interval(15_000).pipe(
      map(() => ({
        kind: 'heartbeat' as const,
        occurredAt: new Date().toISOString(),
      })),
    );
    return merge(changes, heartbeat);
  }

  private isKanbanEvent(value: unknown): value is KanbanRealtimeEvent {
    if (!value || typeof value !== 'object') return false;
    const event = value as Partial<KanbanRealtimeEvent>;
    return (
      typeof event.projectId === 'string' &&
      typeof event.leadId === 'string' &&
      typeof event.entity === 'string' &&
      typeof event.operation === 'string'
    );
  }
}
