export class LeadCVBruteDto {
    constructor(leadCVBruteEntity) {
        this.id = leadCVBruteEntity.id;
        this.created_time = leadCVBruteEntity.created_time;
        this.ad_id = leadCVBruteEntity.ad_id;
        this.ad_name = leadCVBruteEntity.ad_name;
        this.adset_id = leadCVBruteEntity.adset_id;
        this.adset_name = leadCVBruteEntity.adset_name;
        this.campaign_id = leadCVBruteEntity.campaign_id;
        this.campaign_name = leadCVBruteEntity.campaign_name;
        this.form_id = leadCVBruteEntity.form_id;
        this.form_name = leadCVBruteEntity.form_name;
        this.is_organic = leadCVBruteEntity.is_organic;
        this.platform = leadCVBruteEntity.platform;
        
        this["pour_combien_de_personne_est_le_séjour_?"] = leadCVBruteEntity["pour_combien_de_personne_est_le_séjour_?"];
        this["quel_sera_la_durée_du_séjour_?"] = leadCVBruteEntity["quel_sera_la_durée_du_séjour_?"];
        this["dans_combien_de_temps_souhaitez_vous_partir_?"] = leadCVBruteEntity["dans_combien_de_temps_souhaitez_vous_partir_?"];
        
        this.full_name = leadCVBruteEntity.full_name;
        this.phone = leadCVBruteEntity.phone;
        this.email = leadCVBruteEntity.email;
        this.lead_status = leadCVBruteEntity.lead_status;
    }
}