export class DevisDto {
    constructor(devisRaw) {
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