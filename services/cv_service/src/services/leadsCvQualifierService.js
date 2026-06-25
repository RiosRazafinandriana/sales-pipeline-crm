// application des règles métiers

import * as leadsCvQualifierRepository from "../repositories/leadsCvQualifierRepository.js";
import { LeadCVQualifierDto } from "../dtos/leadsCvQualifierDto.js";

export const getAllLeadsCvQualifier = async () => {
  const leadsCvQualifierEntities =
    await leadsCvQualifierRepository.findleadsCvQualifier();

  return leadsCvQualifierEntities.map(
    (leadsCvQualifier) => new LeadCVQualifierDto(leadsCvQualifier),
  );
};

export const getNewLeadsCount = async () => {
  const threeDaysAgo = new Date();
  threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
  const isoDateLimit = threeDaysAgo.toISOString();

  const totalNewLeads =
    await leadsCvQualifierRepository.findNewLeadsCvQualifier(isoDateLimit);

  return {
    total: totalNewLeads,
  };
};
