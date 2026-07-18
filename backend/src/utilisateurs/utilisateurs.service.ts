import { Injectable } from '@nestjs/common';
import { UtilisateursRepository } from './utilisateurs.repository';

@Injectable()
export class UtilisateursService {
  constructor(private readonly utilisateursRepository: UtilisateursRepository) {}

  async getComCount() {
    return this.utilisateursRepository.getComCount();
  }
}
