import { LeadStatus } from '../lead-status.enum';

export const LEAD_TRANSITIONS: Readonly<
  Record<LeadStatus, readonly LeadStatus[]>
> = {
  [LeadStatus.NOUVEAU]: [
    LeadStatus.INTERESSE,
    LeadStatus.PERDU,
    LeadStatus.A_RECONTACTER,
  ],
  [LeadStatus.CONTACTE]: [],
  [LeadStatus.INTERESSE]: [],
  [LeadStatus.A_RECONTACTER]: [],
  [LeadStatus.DEVIS_ENVOYE]: [],
  [LeadStatus.EN_ATTENTE_REPONSE]: [],
  [LeadStatus.ACQUIS]: [],
  [LeadStatus.PERDU]: [],
};

// permet de vérifier si une transition est légale, si elle existe dans LEAD_TRANSITIONS alors elle est légale
export function isLegalLeadTransition(
  from: LeadStatus,
  to: LeadStatus,
): boolean {
  return LEAD_TRANSITIONS[from]?.includes(to) ?? false;
}
