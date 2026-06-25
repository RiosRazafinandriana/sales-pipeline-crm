export interface LeadCv {
  id: number;
  createdAt: string; // "2026-06-24T07:22:07+00:00"
  adId: string;
  adName: string;
  adsetId: string;
  adsetName: string;
  campaignId: string;
  campaignName: string;
  formId: string;
  formName: string;
  isOrganic: boolean;
  platform: string; // "fb"
  

  guestsCount: string; // "2"
  duration: string; // "1_semaine_-_2_semaines"
  timeToDeparture: string; // "Quand je le voudrais"
  
  // Infos du prospect
  fullName: string;
  phone: string;
  email: string;
  
  // Suivi commercial
  status: string; // "created"
  qualification: 'chaud' | 'tiede' | 'froid'; // Union type pour plus de sécurité
  scoring: number;
  isQuoteSent: boolean; // Devis_envoyer
  assignedTo: string; // responsable_attribuer
  amount?: number; // montant
  devis_status?:  string  
}

// Status :   Nouveau lead , Devis envoyé , Devis signé , Payé effectué
export function getStatusLead(lead: LeadCv): string {
  const statusMapping: Record<string, string> = {
    "paid": "Paiement effectué",
    "signed": "Devis signé",
    "en attente de reponse": "Devis envoyé",
    "a repondu": "En cours"
  };
  return (lead.devis_status && statusMapping[lead.devis_status]) || "Nouveau lead";
}

