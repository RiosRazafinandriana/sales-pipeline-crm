import { InteractionRow } from '../../interactions/interactions.repository';
import { LeadStatus } from './lead-status.enum';

export const STATE_WRITER = 'STATE_WRITER';

export interface StateWritePlan {
  leadUpdate?: { leadId: string; newStatus: LeadStatus };
  interactions: InteractionRow[];
}

export interface StateWriteResult {
  lead: Record<string, unknown> | null;
  interactions: Record<string, unknown>[];
}

export interface StateWriter {
  apply(plan: StateWritePlan): Promise<StateWriteResult>;
}
