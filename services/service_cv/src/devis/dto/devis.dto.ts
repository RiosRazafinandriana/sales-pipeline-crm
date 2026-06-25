export class DevisDto {
  id_devis: number;
  created_at: string;
  mail_client: string;
  devis_status: string;
  responsable: string;
  name_client: string;
  phone: string;
  type_offre: string;
  montant_devis_ht: number;
  taxe: number;
  montant_devis_ttc: number;
  devise: string;
  quote_sent_at: string;

  constructor(devisRaw: any) {
    this.id_devis = devisRaw.id_devis;
    this.created_at = devisRaw.created_at;
    this.mail_client = devisRaw.mail_client;
    this.devis_status = devisRaw.devis_status;
    this.responsable = devisRaw.responsable;
    this.name_client = devisRaw.name_client;
    this.phone = devisRaw.phone;
    this.type_offre = devisRaw.type_offre;
    this.montant_devis_ht = Number(devisRaw.montant_devis_ht || 0);
    this.taxe = devisRaw.taxe || 0;
    this.montant_devis_ttc = Number(devisRaw.montant_devis_ttc || 0);
    this.devise = devisRaw.devise || 'EUR';
    this.quote_sent_at = devisRaw.quote_sent_at;
  }
}
