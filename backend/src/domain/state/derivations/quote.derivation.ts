import { StatutDevis } from "src/devis/quotes/quote.constants";
import { LeadStatus } from "../lead-status.enum";


export const LEAD_TARGETS_BY_QUOTE_STATUS: Readonly<Record<StatutDevis, readonly LeadStatus[]>> = {
    [StatutDevis.BROUILLON]: [LeadStatus.DEVIS_A_ENVOYER],
    [StatutDevis.ENVOYE]: [LeadStatus.DEVIS_ENVOYE]
};

export function leadTargetForQuoteStatus(
  status: StatutDevis,
): readonly LeadStatus[] {
  return LEAD_TARGETS_BY_QUOTE_STATUS[status] ?? [];
}
