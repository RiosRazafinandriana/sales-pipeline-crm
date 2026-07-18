import { SetMetadata } from "node_modules/@nestjs/common"

export const IS_PUBLIC_KEY = 'isPublic'

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true)