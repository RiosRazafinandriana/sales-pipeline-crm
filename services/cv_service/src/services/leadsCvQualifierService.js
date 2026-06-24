import * as leadsCvQualifierRepository from '../repositories/leadsCvQualifierRepository.js'
import { LeadCVQualifierDto } from '../dtos/leadsCvQualifierDto.js'

export const getAllLeadsCvQualifier = async () => {
    const leadsCvQualifierEntities = await leadsCvQualifierRepository.findleadsCvQualifier()

    return leadsCvQualifierEntities.map(leadsCvQualifier => new LeadCVQualifierDto(leadsCvQualifier))
}