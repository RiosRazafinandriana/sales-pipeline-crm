export class RoleResponseDto {
  constructor(roleEntity) {
    this.id = roleEntity.id;
    // On transforme en camelCase pour le JSON et on nettoie les colonnes inutiles
    this.roleName = roleEntity.role_name; 
    this.isSystemRole = roleEntity.is_system || false;
  }
}