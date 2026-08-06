export interface InteractionCommercialDto {
  id: string;
  first_name: string;
  last_name: string;
}

export interface InteractionHistoryItemDto {
  id: string;
  qualified_lead_id: string;
  commercial_id: string | null;
  appointment_id: string | null;
  devis_id: string | null;
  type: string;
  canal: string | null;
  auteur_type: string;
  contenu: string | null;
  date_planifiee: string | null;
  duree_appel: number | null;
  statut_communication: string | null;
  created_at: string | null;
  commercial_accounts: InteractionCommercialDto | null;
}

export interface InteractionCallCountsDto {
  nrp: number;
  messagerie: number;
}

export class LeadInteractionsResponseDto {
  constructor(
    public readonly leadId: string,
    public readonly callCounts: InteractionCallCountsDto,
    public readonly interactions: InteractionHistoryItemDto[],
  ) {}
}
