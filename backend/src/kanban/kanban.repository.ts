import {
    BadRequestException,
    ConflictException,
    Inject,
    Injectable,
    InternalServerErrorException,
    Logger,
} from "@nestjs/common";
import { PostgrestError } from "@supabase/supabase-js";
import { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_CLIENT } from "src/config/supabase.providers";

@Injectable()
export class KanbanRepository {
    private readonly logger = new Logger(KanbanRepository.name);

    constructor(
        @Inject (SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
    ){}

    private handleError(context: string, error: PostgrestError, fallbackMessage: string): never {
        this.logger.error(`${context} (code ${error.code}): ${error.message}`, error.details);

        switch (error.code) {
            case '23505':
                throw new ConflictException('Un conflit est survenu lors de l\'opération.');
            case '22P02':
                throw new BadRequestException('Identifiant ou format de donnée invalide.');
            default:
                throw new InternalServerErrorException(fallbackMessage);
        }
    }

    async getLeadsByStatus(
        status: string[],
        projectId: string,
    ) {
        const { data, error } = await this.supabase
            .from('qualified_leads')
            .select(`
                *
            `)
            .eq('project_id', projectId)
            .in('lead_status', status)

        if (error) {
            this.handleError('getLeadsByStatus', error, 'Erreur lors de la récupération des leads.');
        }

        return { leads: data }
    }

    async updateLeadStatus(
        idLead: string,
        newStatus: string
    ){
        const { data, error } = await this.supabase
            .from('qualified_leads')
            .update({ lead_status: newStatus })
            .eq('id', idLead)
            .select()

        if (error) {
            this.handleError('updateLeadStatus', error, 'Erreur lors de la mise à jour du lead.');
        }

        if (!data || data.length === 0) {
            return null
        }

        return data[0]
    }
}