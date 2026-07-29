import { StatutDevis } from 'src/devis/quotes/quote.constants';
import { LeadStatus } from '../lead-status.enum';

// Un tableau vide = ce statut de devis n'entraîne aucun changement de statut
// du lead. Le `Record` sur l'enum complet force à trancher pour chaque statut
// plutôt que de laisser le cas tomber silencieusement dans le filet `?? []`.
export const LEAD_TARGETS_BY_QUOTE_STATUS: Readonly<
  Record<StatutDevis, readonly LeadStatus[]>
> = {
  [StatutDevis.BROUILLON]: [LeadStatus.DEVIS_A_ENVOYER],
  [StatutDevis.ENVOYE]: [LeadStatus.DEVIS_ENVOYE],
  [StatutDevis.A_RELANCER]: [LeadStatus.A_RELANCER],
  [StatutDevis.SIGNE]: [],
  [StatutDevis.REFUSE]: [],
  [StatutDevis.PAYE]: [],
};

export function leadTargetForQuoteStatus(
  status: StatutDevis,
): readonly LeadStatus[] {
  return LEAD_TARGETS_BY_QUOTE_STATUS[status] ?? [];
}
