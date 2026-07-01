import type { LeadCv } from "../model/lead.types";

export function getStatusLead(lead: LeadCv): string {
  const statusMapping: Record<string, string> = {
    paid: "Paiement effectué",
    signed: "Devis signé",
    "en attente de reponse": "Devis envoyé",
    "a repondu": "En cours",
  };

  return (
    (lead.devis_status && statusMapping[lead.devis_status]) || "Nouveau lead"
  );
}
