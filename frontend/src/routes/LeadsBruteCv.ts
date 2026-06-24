import axios from 'axios';

// 1. Interface basée sur la table public.leads_cv_brute
export interface LeadCvBrute {
  id: number; // bigint en SQL se traduit généralement par number ou string en JS (ici number selon votre exemple)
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
  
  // Alignement avec les colonnes contenant des points d'interrogation et des espaces
  "pour_combien_de_personne_est_le_séjour_?": string | null;
  "quel_sera_la_durée_du_séjour_?": string | null;
  "dans_combien_de_temps_souhaitez_vous_partir_?": string | null;
  
  full_name: string | null;
  phone: string | null;
  email: string; // 'not null' dans le schéma
  lead_status: string; // 'not null' avec valeur par défaut 'created'
}

// 2. Interface pour la réponse de l'API brute
interface ApiResponse {
  success: boolean;
  data: LeadCvBrute[];
}

const API_BASE_URL = 'http://127.0.0.1:3000/api';

// 3. Service pour interagir avec l'endpoint /leadscvbrute/
export const LeadCvBruteService = {
  getLeads: async (): Promise<LeadCvBrute[]> => {
    try {
      const response = await axios.get<ApiResponse>(`${API_BASE_URL}/leadscvbrute/`);
      
      if (response.data && response.data.success) {
        return response.data.data;
      }
      return [];
    } catch (error) {
      console.error("Erreur lors de la récupération des leads bruts:", error);
      throw error;
    }
  }
};