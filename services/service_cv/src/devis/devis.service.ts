import { Injectable } from '@nestjs/common';
import { DevisRepository } from './devis.repository';
import { DevisDto } from './dto/devis.dto';

@Injectable()
export class DevisService {
  constructor(private readonly devisRepository: DevisRepository) {}

  async getDevisDashboard() {
    const [listeDevis, donneesStats, totalCaPotentiel] = await Promise.all([
      this.devisRepository.findAllDevis(),
      this.devisRepository.getDevisStatsRaw(),
      this.devisRepository.getCaPotentielTotal(),
    ]);

    const stats = {
      devisTotal: donneesStats.length,
      devisEnvoyes: 0,
      devisAcceptes: 0,
      totalCaPotentiel,
      tauxEngagement: 0, 
    };

    donneesStats.forEach((devis) => {
      if (devis.devis_status === 'en attente de reponse') {
        stats.devisEnvoyes += 1;
      } else if (devis.devis_status === 'gagne' || devis.devis_status === 'valide') {
        stats.devisAcceptes += 1;
      }
    });

    if (stats.devisTotal > 0) {
      stats.tauxEngagement = ((stats.devisAcceptes / stats.devisTotal) * 100).toFixed(1) as any;
    }

    const devisNettoyes = listeDevis.map((devis) => new DevisDto(devis));
    
    return { stats, devis: devisNettoyes };
  }
}