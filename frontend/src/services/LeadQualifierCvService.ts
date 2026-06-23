import axios from 'axios';

export interface LeadQualifierCv {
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
  
  "pour_combien_de_personne_est_le_séjour_?": string | null;
  "quel_sera_la_durée_du_séjour_?": string | null;
  "dans_combien_de_temps_souhaitez_vous_partir_?": string | null;
  
  full_name: string | null;
  phone: string | null;
  email: string; 
  lead_status: string; 
  qualification_lead: string | null;
  scoring: number | null; 
  Devis_envoyer: boolean | null; 
  responsable_attribuer: string | null;
}

interface ApiResponse {
    success: boolean;
    data: LeadQualifierCv[];
}

const API_BASE_URL = 'http://127.0.0.1:3000/api';

export const LeadQualifierCvService = {
  getLeads: async (): Promise<LeadQualifierCv[]> => {
    try {
      const response = await axios.get<ApiResponse>(`${API_BASE_URL}/leadscvqualifier/`);
      
      return response.data.data; 
    
    } catch (error) {
      console.error("Erreur lors de la récupération des leads qualifiés:", error);
      throw error;
    }
  }
};