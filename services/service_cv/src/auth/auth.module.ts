import { Module } from "node_modules/@nestjs/common";
import { SupabaseModule } from "src/config/supabase.module";
import { AuthGuard } from "./auth.guard";
import { RolesGuard } from "./roles.guard";

@Module({
    imports: [SupabaseModule],
    providers: [AuthGuard, RolesGuard],
    exports: [AuthGuard, RolesGuard]
})
export class AuthModule{}