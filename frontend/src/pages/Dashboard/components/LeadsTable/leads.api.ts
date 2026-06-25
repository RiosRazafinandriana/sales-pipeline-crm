import type { LeadCv } from '../../../../types/LeadsCv';


export async function getLeadsCv(): Promise<LeadCv[]> {
  const apiUrl = import.meta.env.VITE_API_URL;
  const response = await fetch(`${apiUrl}/api/leadscvqualifier`);

  if (!response.ok) {
    throw new Error(`Erreur HTTP ${response.status}`);
  }

  const rawData = await response.json();

 return rawData.data.map((lead: any) => mapToLeadData(lead));
  

}

export function mapToLeadData(raw: any): LeadCv {
  return {
    id: raw.id,
    createdAt: raw.created_time,
    adId: raw.ad_id,
    adName: raw.ad_name,
    adsetId: raw.adset_id,
    adsetName: raw.adset_name,
    campaignId: raw.campaign_id,
    campaignName: raw.campaign_name,
    formId: raw.form_id,
    formName: raw.form_name,
    isOrganic: raw.is_organic,
    platform: raw.platform,
    guestsCount: raw.pour_combien_de_personne_est_le_séjour_,
    duration: raw.quel_sera_la_durée_du_séjour_,
    timeToDeparture: raw.dans_combien_de_temps_souhaitez_vous_partir_,
    fullName: raw.full_name,
    phone: raw.phone,
    email: raw.email,
    status: raw.lead_status,
    qualification: raw.qualification_lead,
    scoring: raw.scoring,
    isQuoteSent: raw.Devis_envoyer,
    assignedTo: raw.responsable_attribuer,
    amount: raw.devis_envoyer_cv.montant,
    devis_status : raw.devis_envoyer_cv.devis_status
  };
}


