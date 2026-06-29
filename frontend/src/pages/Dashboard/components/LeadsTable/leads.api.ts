import type { LeadCv } from "../../../../types/LeadsCv";
import apiClient from "../../../../config/apiClient";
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

  const params: Record<string, string> = {
    page: String(page),
    limit: String(limit),
  };

  if (filters.search) params.search = filters.search;
  if (filters.minPrice !== "" && filters.minPrice != null)
    params.minPrice = String(filters.minPrice);
  if (filters.maxPrice !== "" && filters.maxPrice != null)
    params.maxPrice = String(filters.maxPrice);
  if (filters.devisStatus && filters.devisStatus !== "Tous")
    params.devisStatus = filters.devisStatus;

  const response = await apiClient.get('/api/leadscvqualifier', { params });

  const rawData = response.data;

  return {
    leads: rawData.data.data.map((lead: any) => mapToLeadData(lead)),
    total: rawData.data.total,
    totalPages: rawData.data.totalPages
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
    devis_status : raw.devis_status
  };
}