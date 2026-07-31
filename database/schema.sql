    -- =============================================================================
    -- TABLES
    -- =============================================================================

    CREATE TABLE IF NOT EXISTS "roles" (
        "id" SERIAL PRIMARY KEY,
        "role_name" TEXT NOT NULL UNIQUE
    );

    -- juste créer une table <nom_role>_accounts avec la même logique (1-1)
    CREATE TABLE IF NOT EXISTS "users" (
        "id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
        "email" TEXT NOT NULL UNIQUE,
        "password_hash" TEXT NOT NULL,          
        "role_id" INTEGER NOT NULL REFERENCES "roles"("id"),  
        "is_active" BOOLEAN DEFAULT true,       
        "hashed_refresh_token" TEXT,
        "created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS "client_accounts" (
        "id" UUID REFERENCES "users" ("id") ON DELETE CASCADE PRIMARY KEY,
        "account_name" TEXT NOT NULL,
        "contact_name" TEXT,
        "contact_email" TEXT UNIQUE,
        "is_active" BOOLEAN DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS "commercial_accounts" (
        "id" UUID REFERENCES "users" ("id") ON DELETE CASCADE PRIMARY KEY,
        "first_name" TEXT NOT NULL,
        "last_name" TEXT NOT NULL,
        "is_active" BOOLEAN DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS "projects" (
        "id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
        "account_id" UUID NOT NULL REFERENCES "client_accounts"("id") ON DELETE CASCADE,
        "project_name" TEXT NOT NULL,
        "project_slug" TEXT NOT NULL UNIQUE,
        "status" TEXT DEFAULT 'active',
        "custom_fields" JSONB,
        "created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS "commercial_projects" (
        "commercial_id" UUID REFERENCES "commercial_accounts"("id") ON DELETE CASCADE,
        "project_id" UUID REFERENCES "projects"("id") ON DELETE CASCADE,
        "created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        
        PRIMARY KEY ("commercial_id", "project_id")
    );

    CREATE TABLE IF NOT EXISTS "quote_templates" (
        "id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
        "project_id" UUID NOT NULL UNIQUE REFERENCES "projects"("id") ON DELETE CASCADE,
        "name" TEXT NOT NULL,
        "issuer_name" TEXT NOT NULL,
        "issuer_address" TEXT NOT NULL,
        "issuer_email" TEXT NOT NULL,
        "issuer_phone" TEXT NOT NULL,
        "issuer_registration" TEXT,
        "default_subject" TEXT NOT NULL,
        "default_introduction" TEXT,
        "default_terms" TEXT,
        "footer_text" TEXT,
        "currency" TEXT NOT NULL DEFAULT 'EUR',
        "default_tax_rate" NUMERIC NOT NULL DEFAULT 20 CHECK ("default_tax_rate" BETWEEN 0 AND 100),
        "validity_days" INTEGER NOT NULL DEFAULT 30 CHECK ("validity_days" BETWEEN 1 AND 365),
        "accent_color" TEXT NOT NULL DEFAULT '#1F7A5C',
        "default_line_items" JSONB NOT NULL DEFAULT '[]'::jsonb,
        "updated_by" UUID REFERENCES "users"("id") ON DELETE SET NULL,
        "created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        "updated_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );

    -- automatisation injecte le project_id car un automatisation par projet
    CREATE TABLE IF NOT EXISTS "qualified_leads" (
        "id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
        "project_id" UUID NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
        "source" TEXT,
        "full_name" TEXT,
        "phone" TEXT,
        "email" TEXT,
        "qualification_lead" TEXT,
        "lead_status" TEXT DEFAULT 'nouveau', -- valeurs :  nouveau, intéressé, devis_a_envoyer, a_recontacter, devis_envoyé, a_repondu, a_relancer, acquis, perdu
        "scoring" INTEGER,
        "est_priorite" BOOLEAN DEFAULT false,
        "is_email_bienvenue_sent" BOOLEAN DEFAULT false,
        "custom_fields_value" JSONB,
        "created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );

    -- table d'association "Interactions" pour suivre les interactions entre commercial et lead (commentaires, appels, messages), la clé étrangère vers commercial doit être nullable pour ne pas se limiter aux actions commerciales
    CREATE TABLE IF NOT EXISTS "interactions" (
        "id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
        "qualified_lead_id" UUID NOT NULL REFERENCES "qualified_leads"("id") ON DELETE RESTRICT,
        "commercial_id" UUID NULL REFERENCES "commercial_accounts"("id") ON DELETE SET NULL,
        "type" TEXT NOT NULL, -- ex: commentaire, appel, rappel, message, changement_statut
        "canal" TEXT, -- ex: gmail, whatsapp, sms
        "auteur_type" TEXT NOT NULL, -- ex: commercial, système, ...
        "contenu" TEXT,
        "recontact_date" TIMESTAMPTZ,
        "duree_appel" INT,
        "statut_communication" TEXT, -- ex: a_repondu, a_recontacter, envoyé, nrp, non_attribué
        "created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS "devis" (
        "id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
        "qualified_lead_id" UUID NOT NULL REFERENCES "qualified_leads"("id") ON DELETE CASCADE,
        "devis_number" TEXT UNIQUE,
        "subject" TEXT,
        "amount_ttc" NUMERIC,
        "amount_ht" NUMERIC,
        "tax_rate" NUMERIC,
        "tax_amount" NUMERIC,
        "devise" TEXT DEFAULT 'EUR',
        "devis_status" TEXT DEFAULT 'brouillon', -- valeurs : brouillon, envoyé, signé, refusé, payé, a_relancer
        "sent_at" TIMESTAMPTZ,
        "valid_until" TIMESTAMPTZ,
        "reponse" TEXT,
        "reponse_date" TIMESTAMPTZ,
        "signed_at" TIMESTAMPTZ,
        "stripe_payment_link" TEXT,
        "pdf_url" TEXT,
        "document_path" TEXT,
        "line_items" JSONB,
        "template_snapshot" JSONB,
        "offer_name" TEXT,
        "introduction" TEXT,
        "terms" TEXT,
        "validity_days" INT,
        "updated_at" TIMESTAMP WITH TIME ZONE NULL DEFAULT NOW() , 
        "created_by" UUID REFERENCES "users"("id") ON DELETE SET NULL,
        "created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS "reponses" (
        "id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
        "devis_id" UUID NOT NULL REFERENCES "devis"("id") ON DELETE CASCADE,
        "canal" TEXT, -- valeurs : gmail, whatsapp, ...
        "received_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW() 
    );

    CREATE TABLE IF NOT EXISTS "relances" (
        "id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
        "devis_id" UUID NOT NULL REFERENCES "devis"("id") ON DELETE CASCADE,
        "type_relance" TEXT, -- default = J+1, values: J+1, J+3, J+7
        "statut_relance" TEXT, -- default 'à valider', values: à valider, validé
        "date_envoi" TIMESTAMP WITH TIME ZONE, -- existe quand statut passe à 'validé'
        "created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS "make_automations" (
        -- Identifiants
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        scenario_id VARCHAR(255) UNIQUE NOT NULL, -- L'ID du scénario sur Make (ex: 123456)
        
        -- Informations de base
        name VARCHAR(255) NOT NULL,              
        description TEXT,                       
        folder_name VARCHAR(255),               
        project_id UUID REFERENCES "projects"("id") ON DELETE CASCADE,
        -- État et Configuration
        is_active BOOLEAN DEFAULT true,          
        webhook_url TEXT,                        
        
    
        last_run_at TIMESTAMPTZ,               
        last_status VARCHAR(50),                 
        error_message TEXT,                     
        
        
        -- Horodatage Supabase
        created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
    );

    -- Schéma proposé pour la table `automation_logs`
    -- Gardez l'upsert sur `imt_id` tel qu'utilisé par le backend.

    CREATE TABLE IF NOT EXISTS automation_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    imt_id VARCHAR(255) UNIQUE NOT NULL,
    execution_id VARCHAR(255) NOT NULL,
    scenario_id VARCHAR(255),
    scenario_name VARCHAR(255),
    event_type VARCHAR(255),
    status_code INTEGER,
    timestamp_utc TIMESTAMPTZ NOT NULL,
    duration_ms INTEGER DEFAULT 0,
    operations_consumed INTEGER DEFAULT 0,
    transfer_bytes BIGINT DEFAULT 0,
    error_details TEXT,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
    );

    -- 1. Création de la table pour les comptes e-mail
    CREATE TABLE public.mail_accounts (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        provider TEXT NOT NULL CHECK (provider IN ('GMAIL', 'OUTLOOK')),
        email TEXT NOT NULL,
        encrypted_refresh_token TEXT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,

        -- Un utilisateur ne peut avoir qu'un seul compte par provider
        CONSTRAINT unique_user_provider UNIQUE (user_id, provider)
    );

    ALTER TABLE public.mail_accounts ENABLE ROW LEVEL SECURITY;


    -- =============================================================================
    -- INDEX
    -- =============================================================================
    CREATE INDEX IF NOT EXISTS "idx_commercial_projects_project" ON "commercial_projects"("project_id");
    CREATE INDEX IF NOT EXISTS "idx_quote_templates_project" ON "quote_templates"("project_id");
    CREATE INDEX IF NOT EXISTS "idx_devis_qualified_lead_id" ON "devis"("qualified_lead_id");
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_devis_generated_draft_per_lead"
        ON "devis"("qualified_lead_id")
        WHERE "devis_status" = 'brouillon' AND "document_path" IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_reponses_devis_id ON reponses (devis_id);
    CREATE INDEX IF NOT EXISTS idx_devis_status_created_at ON devis (devis_status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_reponses_devis_received ON reponses (devis_id, received_at DESC);


    -- Index pour accélérer les recherches par ID Make ou statut
    CREATE INDEX idx_make_automations_scenario_id ON public.make_automations(scenario_id);
    CREATE INDEX idx_make_automations_status ON public.make_automations(last_status);
    CREATE INDEX IF NOT EXISTS idx_automation_logs_timestamp_utc ON automation_logs (timestamp_utc);
    CREATE INDEX IF NOT EXISTS idx_automation_logs_scenario_id ON automation_logs (scenario_id);
    CREATE INDEX IF NOT EXISTS "idx_qualified_leads_project_status" ON "qualified_leads"("project_id", "lead_status");

    -- Index trigram pour accélérer la recherche par nom/email (ILIKE '%terme%') du kanban
    CREATE EXTENSION IF NOT EXISTS pg_trgm;
    CREATE INDEX IF NOT EXISTS idx_qualified_leads_full_name_trgm ON qualified_leads USING gin (full_name gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_qualified_leads_email_trgm ON qualified_leads USING gin (email gin_trgm_ops);

    CREATE INDEX IF NOT EXISTS idx_interaction_lead_created ON interactions(qualified_lead_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_interaction_type ON interactions(type);

    -- =============================================================================
    -- FONCTIONS
    -- =============================================================================

    CREATE OR REPLACE FUNCTION apply_lead_state_change(
        p_lead_update jsonb,
        p_interactions jsonb
    )
    RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
    DECLARE
        v_lead qualified_leads%ROWTYPE;
        v_lead_json jsonb := NULL;
        v_interactions jsonb := '[]'::jsonb;
        v_row jsonb;
        v_inserted interactions%ROWTYPE;
    BEGIN
        IF p_lead_update IS NOT NULL AND p_lead_update <> 'null'::jsonb THEN
            UPDATE qualified_leads
                SET lead_status = p_lead_update->>'newStatus'
                WHERE id = (p_lead_update->>'leadId')::uuid
                RETURNING * INTO v_lead;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'Lead % introuvable', p_lead_update->>'leadId'
                    USING ERRCODE = 'P0002';
            END IF;

            v_lead_json := to_jsonb(v_lead);
        END IF;

        FOR v_row IN
            SELECT value FROM jsonb_array_elements(COALESCE(p_interactions, '[]'::jsonb))
        LOOP
            INSERT INTO interactions (
                qualified_lead_id, commercial_id, type, auteur_type,
                canal, contenu, duree_appel, statut_communication, recontact_date
            )
            VALUES (
                (v_row->>'qualified_lead_id')::uuid,
                (v_row->>'commercial_id')::uuid,
                v_row->>'type',
                v_row->>'auteur_type',
                v_row->>'canal',
                v_row->>'contenu',
                (v_row->>'duree_appel')::int,
                v_row->>'statut_communication',
                (v_row->>'recontact_date')::timestamptz
            )
            RETURNING * INTO v_inserted;

            v_interactions := v_interactions || to_jsonb(v_inserted);
        END LOOP;

        RETURN jsonb_build_object('lead', v_lead_json, 'interactions', v_interactions);
    END;
    $$;

    -- =============================================================================
    -- POLITIQUES RLS
    -- =============================================================================

    CREATE POLICY "Service role full access" ON public.mail_accounts
        FOR ALL
        USING (true)
        WITH CHECK (true);

    -- Bucket privé : les PDF passent exclusivement par l'endpoint authentifié du
    -- backend. Aucune URL publique Supabase n'est exposée dans les cartes.
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
        'quote-documents',
        'quote-documents',
        false,
        10485760,
        ARRAY['application/pdf']
    )
    ON CONFLICT (id) DO NOTHING;

    -- Invariant d'architecture : « aucune mutation de statut hors backend ».
    -- Make/automation n'écrit qu'à l'INSERTION (états initiaux via les DEFAULT) ;
    -- tout changement de `lead_status` / `devis_status` passe par le backend (couche
    -- domain/state).
    --
    -- STATUT ACTUEL : invariant tenu par CONVENTION, pas par la base. Make se connecte
    -- aujourd'hui avec la SERVICE_ROLE key (comme le backend), qui contourne la RLS et
    -- possède tous les privilèges — un garde-fou RLS/GRANT serait donc sans effet tant
    -- que Make n'a pas de rôle dédié. On a fait le choix de NE PAS le durcir pour
    -- l'instant afin de ne pas complexifier les automatisations.
    --
    -- POUR DURCIR PLUS TARD : donner à Make un rôle dédié (≠ service_role), puis
    -- décommenter et adapter le bloc ci-dessous. Idempotent et sûr (no-op si le rôle
    -- n'existe pas).
    --
    -- DO $$
    -- BEGIN
    --     IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'make_writer') THEN
    --         REVOKE UPDATE ON qualified_leads FROM make_writer;
    --         REVOKE UPDATE ON devis           FROM make_writer;
    --         GRANT  SELECT, INSERT ON qualified_leads TO make_writer;
    --         GRANT  SELECT, INSERT ON devis           TO make_writer;
    --         -- Si Make doit mettre à jour d'AUTRES colonnes, accorder l'UPDATE
    --         -- colonne par colonne en excluant *_status :
    --         -- GRANT UPDATE (full_name, phone, email, scoring, ...) ON qualified_leads TO make_writer;
    --     END IF;
    -- END
    -- $$;

    -- =============================================================================
    -- NOTES
    -- =============================================================================
    -- ne pas oublier les index pour la performance
    -- v3 : ajout gestion des newsletters
    -- l'enregistrement des logs automatisations reste inchangé : utilisez toujours `imt_id` en conflit pour l'upsert.
