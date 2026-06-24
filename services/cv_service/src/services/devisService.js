import * as devisRepository from '../repositories/devisRepository.js';
import { DevisDto } from '../dtos/devisDto.js';

export const getDevisDashboard = async () => {
    const [listeDevis, donneesStats, totalCaPotentiel] = await Promise.all([
        devisRepository.findAllDevis(),
        devisRepository.getDevisStatsRaw(),
        devisRepository.getCaPotentielTotal()
    ]);

    const stats = {
        devisTotal: donneesStats.length,
        //totalMontantHt: 0,
        devisEnvoyes: 0,
        devisAcceptes: 0,
        totalCaPotentiel: totalCaPotentiel,
        tauxEngagement: 0
    };

    donneesStats.forEach(devis => {
        /*const montant = Number(devis.montant_devis_ht || 0);
        stats.totalMontantHt += montant;*/

        if (devis.devis_status === 'en attente de reponse') {
            stats.devisEnvoyes += 1;
        } else if (devis.devis_status === 'gagne' || devis.devis_status === 'valide') {
            // Note : Ajuster 'gagne'/'valide' selon ce qui apparaîtra en BDD plus tard
            stats.devisAcceptes += 1;
        }

        if (stats.devisTotal > 0) {
            stats.tauxEngagement = Number((stats.devisAcceptes / stats.devisTotal) * 100).toFixed(1)
        }
    });

    const listeDevisNettoyees = listeDevis.map(devis => new DevisDto(devis))

    return {
        stats,
        devis: listeDevisNettoyees
    };
};