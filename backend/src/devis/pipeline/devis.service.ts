import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { ProjectsService } from 'src/projects/projects.service';
import { DevisRepository } from './devis.repository';
import { StatutDevis } from 'src/domain';

@Injectable()
export class DevisService {
  constructor(
    private readonly devisRepository: DevisRepository,
    private readonly projectsService: ProjectsService,
  ) {}

  // Pipeline des devis (donut "par statut") : total des devis non refusés du
  // projet + répartition par qualification du lead (chaud / tiede / froid),
  // plus le segment "à relancer".
  // Les segments sont exclusifs : un devis au statut `a_relancer` est compté
  // dans `aRelancer` et n'est pas re-compté dans sa qualification.
  async getPipeline(projectId: string, user: AuthenticatedUser) {
    // `projectId` vient de la query : sans ce contrôle, n'importe quel client
    // authentifié lirait le pipeline d'un projet qui ne lui appartient pas.
    await this.projectsService.requireAccessibleProject(user.id, projectId);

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
