import { Transform } from "class-transformer"
import { IsArray, IsOptional, IsString, IsUUID } from "class-validator"

const STATUS_MAP: Record<string, string[]> = {
    a_contacter: ['nouveau'],
    a_preparer: ['intéressé'],
    a_envoyer: ['devis_envoyé'],
    a_relancer: ['a_relancer'],
    a_repondu: ['a_repondu'],
    en_attente_reponse: ['en_attente_reponse']
}

export class GetLeadsStatusQueryDto {
    // Projet (tenant) sur lequel filtrer les leads du kanban.
    @IsUUID()
    projectId!: string;

    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    @Transform(({ value }) => {
        if (!value) {
            return undefined
        }

        if (STATUS_MAP[value]) {
            return STATUS_MAP[value]
        }

        return Array.isArray(value) ? value : [value]
    })
    statuses?: string[]

    // Terme de recherche (nom ou email). Normalisé : trim, et undefined si vide.
    @IsOptional()
    @IsString()
    @Transform(({ value }) => {
        if (typeof value !== 'string') {
            return undefined
        }

        const trimmed = value.trim()
        return trimmed.length > 0 ? trimmed : undefined
    })
    search?: string
}