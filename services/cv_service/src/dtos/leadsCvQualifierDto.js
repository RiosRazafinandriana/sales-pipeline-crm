export class LeadCVQualifierDto {
    constructor(leadCVQualifierEntity) {
        this.id = leadCVQualifierEntity.id;
        this.created_time = leadCVQualifierEntity.created_time;
        this.ad_id = leadCVQualifierEntity.ad_id;
        this.ad_name = leadCVQualifierEntity.ad_name;
        this.adset_id = leadCVQualifierEntity.adset_id;
        this.adset_name = leadCVQualifierEntity.adset_name;
        this.campaign_id = leadCVQualifierEntity.campaign_id;
        this.campaign_name = leadCVQualifierEntity.campaign_name;
        this.form_id = leadCVQualifierEntity.form_id;
        this.form_name = leadCVQualifierEntity.form_name;
        this.is_organic = leadCVQualifierEntity.is_organic;
        this.platform = leadCVQualifierEntity.platform;
        this["pour_combien_de_personne_est_le_séjour_?"] = leadCVQualifierEntity["pour_combien_de_personne_est_le_séjour_?"];
        this["quel_sera_la_durée_du_séjour_?"] = leadCVQualifierEntity["quel_sera_la_durée_du_séjour_?"];
        this["dans_combien_de_temps_souhaitez_vous_partir_?"] = leadCVQualifierEntity["dans_combien_de_temps_souhaitez_vous_partir_?"];
        this.full_name = leadCVQualifierEntity.full_name;
        this.phone = leadCVQualifierEntity.phone;
        this.email = leadCVQualifierEntity.email;
        this.lead_status = leadCVQualifierEntity.lead_status;
        this.qualification_lead = leadCVQualifierEntity.qualification_lead;
        this.scoring = leadCVQualifierEntity.scoring;
        this.Devis_envoyer = leadCVQualifierEntity.Devis_envoyer;
        this.responsable_attribuer = leadCVQualifierEntity.responsable_attribuer;
    }
}