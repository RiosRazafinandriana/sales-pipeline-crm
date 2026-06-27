import { Module } from '@nestjs/common';
import { UtilisateursController } from './utilisateurs.controller';
import { UtilisateursService } from './utilisateurs.service';
import { UtilisateursRepository } from './utilisateurs.repository';

@Module({
  controllers: [UtilisateursController],
  providers: [UtilisateursService, UtilisateursRepository],
  exports: [UtilisateursService],
})
export class UtilisateursModule {}
