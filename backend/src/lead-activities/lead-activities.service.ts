import { Injectable } from "node_modules/@nestjs/common";
import { LeadActivitiesRepository } from "./lead-activities.repository";

export type LeadActivitiesPeriod = '7_jours' | 'cette_semaine' | '30_jours';

@Injectable()
export class LeadActivitiesService {
    constructor(
        private readonly leadActivitiesRepository: LeadActivitiesRepository
    ){}

    async getLeadActivitiesCountPerType(period: LeadActivitiesPeriod){
        const data = await this.leadActivitiesRepository.getLeadActivitiesCountPerType(period)

        return data
    }
}