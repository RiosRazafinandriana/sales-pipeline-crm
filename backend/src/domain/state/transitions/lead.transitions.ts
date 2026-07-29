import { LeadStatus } from '../lead-status.enum';

export const LEAD_TRANSITIONS: Readonly<
  Record<LeadStatus, readonly LeadStatus[]>
> = {
  [LeadStatus.NOUVEAU]: [
    LeadStatus.INTERESSE,
    LeadStatus.PERDU,
    LeadStatus.A_RECONTACTER,
  ],
  [LeadStatus.INTERESSE]: [LeadStatus.DEVIS_A_ENVOYER],
  [LeadStatus.A_RECONTACTER]: [LeadStatus.INTERESSE, LeadStatus.PERDU],

  [LeadStatus.DEVIS_A_ENVOYER]: [LeadStatus.DEVIS_ENVOYE],
  [LeadStatus.DEVIS_ENVOYE]: [],
  // Sorties de la relance encore fermées : elles s'ouvriront avec les
  // dérivations des statuts de devis `signé` et `refusé` (vers acquis/perdu).
  [LeadStatus.A_RELANCER]: [],
  [LeadStatus.ACQUIS]: [],

  // Flottant : ni entrée ni sortie tant que son rôle n'est pas tranché.
  [LeadStatus.A_REPONDU]: [],

  [LeadStatus.PERDU]: [],
};

// permet de vérifier si une transition est légale, si elle existe dans LEAD_TRANSITIONS alors elle est légale
export function isLegalLeadTransition(
  from: LeadStatus,
  to: LeadStatus,
): boolean {
  return LEAD_TRANSITIONS[from]?.includes(to) ?? false;
}
