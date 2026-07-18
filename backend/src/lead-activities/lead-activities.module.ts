import { Module } from "node_modules/@nestjs/common";
import { AuthModule } from "src/auth/auth.module";
import { SupabaseModule } from "src/config/supabase.module";
import { LeadActivitiesRepository } from "./lead-activities.repository";
import { LeadActivitiesService } from "./lead-activities.service";
import { LeadActivitiesController } from "./lead-activities.controller";

@Module({
    imports: [
        AuthModule,
        SupabaseModule
    ],
    controllers: [LeadActivitiesController],
    providers: [LeadActivitiesRepository, LeadActivitiesService],
    exports: [LeadActivitiesService]
})

export class LeadActivitiesModule {}