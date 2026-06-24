export interface LeadsCv {
  id: string;
  created_time: Date;
  campaign_name: string; // exemple : Prospect Mada trek
  platform: string; // fb , insta , google ads
  pour_combien_de_personne_est_le_séjour: number; // exemple : 2
  quel_sera_la_durée_du_séjour: string; // exemple : 1 semaine-2 semaines
  dans_combien_de_temps_souhaitez_vous_partir: string; // exemple : des qu il fait chaud ou dans 1 an
  full_name: string; // exemple :  Rindraniaina Razafindrakoto
  phone: string; // exemple : 0343780217
  email: string; // exemple : razafindrakoto153@gmail.com
  lead_status: string; // exemple : created , qualified etc
  status?: string; // exemple: a relancer ,
  qualification_lead: string;
  scoring: number;
  devis_envoyer: boolean;
  responsable_attribuer: string;
  newsletter_status: "enabled" | "disabled";
}
