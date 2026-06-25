export class LeadCvQualifierDto {
  id: number;
  created_time: string;
  ad_id: string;
  ad_name: string;
  adset_id: string;
  adset_name: string;
  campaign_id: string;
  campaign_name: string;
  form_id: string;
  form_name: string;
  is_organic: boolean;
  platform: string;
  pour_combien_de_personne_est_le_séjour_: string;
  quel_sera_la_durée_du_séjour_: string;
  dans_combien_de_temps_souhaitez_vous_partir_: string;
  full_name: string;
  phone: string;
  email: string;
  lead_status: string;
  qualification_lead: string;
  scoring: number;
  Devis_envoyer: string;
  responsable_attribuer: string;
  montantDevisTtc: number | null;
  devis_status: string;

  constructor(entity: any) {
    this.id = entity.id;
    this.created_time = entity.created_time;
    this.ad_id = entity.ad_id;
    this.ad_name = entity.ad_name;
    this.adset_id = entity.adset_id;
    this.adset_name = entity.adset_name;
    this.campaign_id = entity.campaign_id;
    this.campaign_name = entity.campaign_name;
    this.form_id = entity.form_id;
    this.form_name = entity.form_name;
    this.is_organic = entity.is_organic;
    this.platform = entity.platform;
    this.pour_combien_de_personne_est_le_séjour_ =
      entity['pour_combien_de_personne_est_le_séjour_?'];
    this.quel_sera_la_durée_du_séjour_ =
      entity['quel_sera_la_durée_du_séjour_?'];
    this.dans_combien_de_temps_souhaitez_vous_partir_ =
      entity['dans_combien_de_temps_souhaitez_vous_partir_?'];
    this.full_name = entity.full_name;
    this.phone = entity.phone;
    this.email = entity.email;
    this.lead_status = entity.lead_status;
    this.qualification_lead = entity.qualification_lead;
    this.scoring = entity.scoring;
    this.Devis_envoyer = entity.Devis_envoyer;
    this.responsable_attribuer = entity.responsable_attribuer;
    const devis = entity.devis_envoyer_cv?.[0];
    this.montantDevisTtc = devis?.montant_devis_ttc ?? null;
    this.devis_status = devis?.devis_status ?? null;
  }
}
