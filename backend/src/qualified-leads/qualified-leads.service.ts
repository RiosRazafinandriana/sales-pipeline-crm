import { Injectable } from "node_modules/@nestjs/common";
import { QualifiedLeadsRepository } from "./qualified-leads.repository";

@Injectable()
export class QualifiedLeadsService {
    constructor(private readonly qualifiedRepository: QualifiedLeadsRepository){}

    async getQualifiedLeads(){
        return this.qualifiedRepository.getQualifiedLeads()
    }
}