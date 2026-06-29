import type { LeadCv } from "../../../../types/LeadsCv";

interface GetLeadsResponse {
  leads: LeadCv[];
  total: number;
  totalPages: number;
}

export interface LeadsFilters {
  search?: string;
  minPrice?: number | "";
  maxPrice?: number | "";
  devisStatus?: string;
}

export async function getLeadsCv(
  page: number = 1,
  limit: number = 10,
  filters: LeadsFilters = {},
): Promise<GetLeadsResponse> {
  const apiUrl = import.meta.env.VITE_API_URL;

  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  if (filters.search) params.set("search", filters.search);
  if (filters.minPrice !== "" && filters.minPrice != null)
    params.set("minPrice", String(filters.minPrice));
  if (filters.maxPrice !== "" && filters.maxPrice != null)
    params.set("maxPrice", String(filters.maxPrice));
  if (filters.devisStatus && filters.devisStatus !== "Tous")
    params.set("devisStatus", filters.devisStatus);

  const response = await fetch(
    `${apiUrl}/api/leadscvqualifier?${params.toString()}`,
  );

  if (!response.ok) {
    throw new Error(`Erreur HTTP ${response.status}`);
  }

  const rawData = await response.json();

  return {
    leads: rawData.data.data.map((lead: any) => mapToLeadData(lead)),
    total: rawData.data.total,
    totalPages: rawData.data.totalPages,
  };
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
    amount: raw.montantDevisTtc,
    devis_status: raw.devis_status,
  };
}
