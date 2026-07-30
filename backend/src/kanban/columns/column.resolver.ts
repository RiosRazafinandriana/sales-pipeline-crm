import { BadRequestException, Injectable } from "@nestjs/common";
import { Column } from "./column.transitions";
import { IColumnService } from "./column-service.interface";
import { NouveauColumnService } from "./nouveau/nouveau.service";
import { EnQualificationColumnService } from "./en-qualification/en-qualification.service";

@Injectable()
export class ColumnResolver {
    private readonly servicesMap = new Map<Column, IColumnService>()

    constructor(
        private readonly nouveauService: NouveauColumnService,
        private readonly enqualificationService: EnQualificationColumnService
    ){
        this.servicesMap.set(Column.NOUVEAU, nouveauService)
        this.servicesMap.set(Column.EN_QUALIFICATION, enqualificationService)
    }

    getService(column: Column): IColumnService {
        const service = this.servicesMap.get(column)

        if (!service) {
            throw new BadRequestException(`Aucun service configuré pour la colonne: ${column}`);
        }

        return service
    }
}