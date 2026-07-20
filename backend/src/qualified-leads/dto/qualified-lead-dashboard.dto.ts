export class QualifiedLeadDashboardDto {
  full_name: string;
  email: string;
  scoring: number;
  qualification_lead: string;
  lead_status: string;
  source: string;
  devis_id: string | null;
  montant_ttc: number | null;
  devise: string | null;

  constructor(entity: any) {
    this.full_name = entity.full_name;
    this.email = entity.email;
    this.scoring = entity.scoring;
    this.qualification_lead = entity.qualification_lead;
    this.lead_status = entity.lead_status;
    this.source = entity.source;

    // devis peut être un objet (relation 1-1) ou un tableau selon Supabase
    const devis = Array.isArray(entity.devis) ? entity.devis[0] : entity.devis;
    this.devis_id = devis?.id ?? null;
    this.montant_ttc = devis?.amount_ttc != null ? Number(devis.amount_ttc) : null;
    this.devise = devis?.devise ?? null;
  }
}
