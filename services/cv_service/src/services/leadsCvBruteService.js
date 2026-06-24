import * as leadsCvBruteRepository from '../repositories/leadsCvBruteRepository.js'
import { LeadCVBruteDto } from '../dtos/leadsCvBruteDto.js'

export const getAllLeadsCvBrute = async () => {
    const leadsCvBruteEntities = await leadsCvBruteRepository.findleadsCvBrute()

    return leadsCvBruteEntities.map(leadsCvBrute => new LeadCVBruteDto(leadsCvBrute))
}