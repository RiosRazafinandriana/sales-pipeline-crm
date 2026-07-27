import { StatutAppel } from '../../../interactions/interactions.constants';
import { LeadStatus } from '../lead-status.enum';

export const LEAD_TARGETS_BY_CALL_OUTCOME: Readonly<
  Record<StatutAppel, readonly LeadStatus[]>
> = {
  [StatutAppel.A_REPONDU]: [LeadStatus.INTERESSE, LeadStatus.PERDU],
  [StatutAppel.A_RECONTACTER]: [LeadStatus.A_RECONTACTER],
  [StatutAppel.NRP]: [],
  [StatutAppel.NON_ATTRIBUE]: [],
};

export function leadTargetsForCallOutcome(
  outcome: StatutAppel,
): readonly LeadStatus[] {
  return LEAD_TARGETS_BY_CALL_OUTCOME[outcome] ?? [];
}
