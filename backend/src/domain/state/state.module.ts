import { Module } from '@nestjs/common';
import { LeadLifecycleService } from './lead-lifecycle.service';
import { LeadStateRepository } from './lead-state.repository';
import { RpcStateWriter } from './rpc-state-writer';
import { STATE_WRITER } from './state-writer';

// Couche de synchronisation d'état. Expose LeadLifecycleService comme point
// d'entrée unique des mutations de statut ; les modules consommateurs (kanban,
// interactions) l'importent. L'écriture est atomique via RpcStateWriter (fonction
// Postgres). SUPABASE_CLIENT est global.
@Module({
  providers: [
    LeadLifecycleService,
    LeadStateRepository,
    { provide: STATE_WRITER, useClass: RpcStateWriter },
  ],
  exports: [LeadLifecycleService],
})
export class StateModule {}
