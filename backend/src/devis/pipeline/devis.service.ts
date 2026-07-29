import { Injectable } from '@nestjs/common';
import { DevisRepository } from './devis.repository';
import { StatutDevis } from '../quotes/quote.constants';

@Injectable()
export class DevisService {
  constructor(private readonly devisRepository: DevisRepository) {}

  // Pipeline des devis (donut "par statut") : total des devis non refusés du
  // projet + répartition par qualification du lead (chaud / tiede / froid),
  // plus le segment "à relancer".
  // Les segments sont exclusifs : un devis au statut `a_relancer` est compté
  // dans `aRelancer` et n'est pas re-compté dans sa qualification.
  async getPipeline(projectId: string) {
    const rows =
      await this.devisRepository.getPipelineRawForProject(projectId);

    const parQualification = { chaud: 0, tiede: 0, froid: 0, aRelancer: 0 };

    for (const row of rows) {
      if (row.devis_status === StatutDevis.A_RELANCER) {
        parQualification.aRelancer += 1;
        continue;
      }

      const qualification = row.qualification_lead;
      if (qualification && qualification in parQualification) {
        parQualification[qualification as keyof typeof parQualification] += 1;
      }
    }

    return { total: rows.length, parQualification };
  }
}
