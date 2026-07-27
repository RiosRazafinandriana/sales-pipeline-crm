import { LeadStatus } from '../lead-status.enum';

// Table de transition du lead : pour chaque statut, l'ensemble des statuts vers
// lesquels une transition est autorisée. TOUTE mutation de `lead_status` — qu'elle
// vienne d'un déplacement manuel dans le kanban ou d'une dérivation d'interaction —
// est validée contre cette table (cf. assertLeadTransition).
//
// Amorcée sur le premier cas (départ `nouveau`, issue d'appel). Pour ouvrir de
// nouvelles transitions, il suffit d'éditer les tableaux ici : c'est le seul
// endroit à toucher. Le type Record force à lister chaque statut, donc l'ajout
// d'une valeur à LeadStatus casse la compilation tant que sa ligne n'est pas
// renseignée (garde-fou d'exhaustivité).
export const LEAD_TRANSITIONS: Readonly<
  Record<LeadStatus, readonly LeadStatus[]>
> = {
  [LeadStatus.NOUVEAU]: [
    LeadStatus.INTERESSE,
    LeadStatus.PERDU,
    LeadStatus.A_RECONTACTER,
  ],
  [LeadStatus.CONTACTE]: [],
  [LeadStatus.INTERESSE]: [
    LeadStatus.DEVIS_ENVOYE,
    LeadStatus.PERDU,
    LeadStatus.A_RECONTACTER,
  ],
  [LeadStatus.A_RECONTACTER]: [],
  [LeadStatus.DEVIS_ENVOYE]: [],
  [LeadStatus.EN_ATTENTE_REPONSE]: [],
  [LeadStatus.ACQUIS]: [],
  [LeadStatus.PERDU]: [],
};

export function isLegalLeadTransition(
  from: LeadStatus,
  to: LeadStatus,
): boolean {
  return LEAD_TRANSITIONS[from]?.includes(to) ?? false;
}
