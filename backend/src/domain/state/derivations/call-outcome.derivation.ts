import { StatutAppel } from '../../../interactions/interactions.constants';
import { LeadStatus } from '../lead-status.enum';

// Règle de dérivation : à partir de l'issue d'un appel
// (`interactions.statut_communication` quand type = 'appel'), l'ensemble des
// statuts de lead atteignables.
//   []      -> aucun changement de statut du lead
//   [x]     -> transition déterministe vers x
//   [x, y]  -> le commercial doit choisir (cf. resolveLeadTarget)
//
// Pour ajouter une issue d'appel : ajouter sa valeur à StatutAppel puis son entrée
// ici. Le type Record garantit l'exhaustivité.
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
