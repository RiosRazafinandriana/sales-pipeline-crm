// Factory Pattern via l'injection de dépendance de Nest.js pour l'instanciation (IoC via Singleton Pattern et DI)

import { Injectable, NotImplementedException } from '@nestjs/common';
import { Column } from 'src/domain';
import { IColumnService } from './column-service.interface';
import { NouveauColumnService } from './nouveau/nouveau.service';
import { EnQualificationColumnService } from './en-qualification/en-qualification.service';
import { DevisAEnvoyerColumnService } from './devis-a-envoyer/devis-a-envoyer.service';
import { ARecontacterColumnService } from './a_recontacter/a-recontacter.service';
import { DevisEnvoyeColumnService } from './devis-envoye/devis-envoye.service';
import { AReponduColumnService } from './a-repondu/a-repondu.service';
import { ARelancerColumnService } from './a-relancer/a-relancer.service';

@Injectable()
export class ColumnResolver {
  private readonly servicesMap = new Map<Column, IColumnService>();

  constructor(
    private readonly nouveauService: NouveauColumnService,
    private readonly enqualificationService: EnQualificationColumnService,
    private readonly devisaenvoyerService: DevisAEnvoyerColumnService,
    private readonly arecontacterService: ARecontacterColumnService,
    private readonly devisenvoyeService: DevisEnvoyeColumnService,
    private readonly areponduService: AReponduColumnService,
    private readonly arelancerService: ARelancerColumnService,
  ) {
    this.servicesMap.set(Column.NOUVEAU, nouveauService);
    this.servicesMap.set(Column.EN_QUALIFICATION, enqualificationService);
    this.servicesMap.set(Column.DEVIS_A_ENVOYER, devisaenvoyerService);
    this.servicesMap.set(Column.A_RECONTACTER, arecontacterService);
    this.servicesMap.set(Column.DEVIS_ENVOYE, devisenvoyeService);
    this.servicesMap.set(Column.A_REPONDU, areponduService);
    this.servicesMap.set(Column.A_RELANCER, arelancerService);
  }

  getService(column: Column): IColumnService {
    const service = this.servicesMap.get(column);

    // La colonne est déjà garantie valide par ParseEnumPipe : une absence ici
    // ne peut signifier que « colonne légitime, pas encore implémentée ».
    if (!service) {
      throw new NotImplementedException(
        `La colonne "${column}" n'est pas encore prise en charge.`,
      );
    }

    return service;
  }
}
