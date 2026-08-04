export type LeadQualification = "chaud" | "tiede" | "froid";

export interface LeadCv {
  id: number;
  createdAt: string;
  adId: string | null;
  adName: string | null;
  adsetId: string | null;
  adsetName: string | null;
  campaignId: string | null;
  campaignName: string | null;
  formId: string | null;
  formName: string | null;
  isOrganic: boolean | null;
  platform: string;
  guestsCount: string | null;
  duration: string | null;
  timeToDeparture: string | null;
  fullName: string;
  phone: string | null;
  email: string;
  status: LeadStatus;
  qualification: LeadQualification;
  scoring: number;
  isQuoteSent: boolean;
  assignedTo: string | null;
  amount?: number;
  devis_status?: string;
}

export interface LeadsFilters {
  search?: string;
  minPrice?: number | "";
  maxPrice?: number | "";
  devisStatus?: string;
}

export interface GetLeadsResponse {
  leads: LeadCv[];
  total: number;
  totalPages: number;
}

export type RawLeadCv = {
  id: number;
  created_time: string;
  ad_id: string | null;
  ad_name: string | null;
  adset_id: string | null;
  adset_name: string | null;
  campaign_id: string | null;
  campaign_name: string | null;
  form_id: string | null;
  form_name: string | null;
  is_organic: boolean | null;
  platform: string | null;
  pour_combien_de_personne_est_le_séjour_?: string | null;
  quel_sera_la_durée_du_séjour_?: string | null;
  dans_combien_de_temps_souhaitez_vous_partir_?: string | null;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  lead_status: string | null;
  qualification_lead: string | null;
  scoring: number | null;
  Devis_envoyer: boolean | null;
  responsable_attribuer: string | null;
  montantDevisTtc?: number | null;
  devis_status?: string | null;
};
import type { LeadStatus } from "./lead-status";
