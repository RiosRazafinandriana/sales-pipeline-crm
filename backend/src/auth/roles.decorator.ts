import { SetMetadata } from "node_modules/@nestjs/common"

export const ROLES_KEY = 'roles'

export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles)