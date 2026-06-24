import * as roleRepository from '../repositories/roleRepository.js';
import { RoleResponseDto } from '../dtos/roleDto.js';

export const getAllRoles = async () => {
  
  const rolesEntities = await roleRepository.findRoles();

  return rolesEntities.map(role => new RoleResponseDto(role));
};