import apiClient from "@/shared/api/apiClient";
import type {
  GetLeadsResponse,
  LeadCv,
  LeadQualification,
  LeadsFilters,
  RawLeadCv,
} from "../model/lead.types";
import { isLeadStatus } from "../model/lead-status";

type ApiLeadListResponse = {
  data: {
    data: RawLeadCv[];
    total: number;
    totalPages: number;
  };
};

function normalizeQualification(value: string | null): LeadQualification {
  if (value === "chaud" || value === "tiede" || value === "froid") {
    return value;
  }

  return "froid";
}

export function mapToLeadData(raw: RawLeadCv): LeadCv {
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
    platform: raw.platform ?? "",
    guestsCount: raw.pour_combien_de_personne_est_le_séjour_ ?? null,
    duration: raw.quel_sera_la_durée_du_séjour_ ?? null,
    timeToDeparture:
      raw.dans_combien_de_temps_souhaitez_vous_partir_ ?? null,
    fullName: raw.full_name ?? "Sans nom",
    phone: raw.phone,
    email: raw.email ?? "",
    status: isLeadStatus(raw.lead_status) ? raw.lead_status : "nouveau",
    qualification: normalizeQualification(raw.qualification_lead),
    scoring: raw.scoring ?? 0,
    isQuoteSent: Boolean(raw.Devis_envoyer),
    assignedTo: raw.responsable_attribuer,
    amount: raw.montantDevisTtc ?? undefined,
    devis_status: raw.devis_status ?? undefined,
  };
}

export async function getLeads(
  projectId: string,
  page: number = 1,
  limit: number = 10,
  filters: LeadsFilters = {},
): Promise<GetLeadsResponse> {
  const params: Record<string, string> = {
    projectId,
    page: String(page),
    limit: String(limit),
  };

  if (filters.search) params.search = filters.search;
  if (filters.minPrice !== "" && filters.minPrice != null) {
    params.minPrice = String(filters.minPrice);
  }
  if (filters.maxPrice !== "" && filters.maxPrice != null) {
    params.maxPrice = String(filters.maxPrice);
  }
  if (filters.devisStatus && filters.devisStatus !== "Tous") {
    params.devisStatus = filters.devisStatus;
  }

  const response = await apiClient.get<ApiLeadListResponse>(
    "/api/leadscvqualifier",
    { params },
  );

  return {
    leads: response.data.data.data.map(mapToLeadData),
    total: response.data.data.total,
    totalPages: response.data.data.totalPages,
  };
}

export async function getRawLeads(projectId: string): Promise<RawLeadCv[]> {
  const response = await apiClient.get<{ success: boolean; data: RawLeadCv[] }>(
    "/api/leadscvbrute/",
    { params: { projectId } },
  );

  return response.data.success ? response.data.data : [];
}

export async function getLeadById(
  projectId: string,
  leadId: string,
): Promise<LeadCv> {
  const response = await apiClient.get<{ data: RawLeadCv }>(
    `/api/leadscvqualifier/${leadId}`,
    { params: { projectId } },
  );

  return mapToLeadData(response.data.data);
}
