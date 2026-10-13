-- =============================================================================
-- Schéma de référence Monetiq Flow
-- =============================================================================

-- =============================================================================
-- NOTES
-- =============================================================================
-- Ne pas oublier les index pour la performance
-- v3 : ajout gestion des newsletters
-- l'enregistrement des logs automatisations reste inchangé : utilisez toujours `imt_id` en conflit pour l'upsert.
-- éviter au max de rédiger des commentaires uniquement quand c'est nécessaire

-- CONSIGNES DE MAINTENABILITÉ :
-- 1. Intemporalité : Rédigez uniquement des commentaires intemporels (evergreen).
--    Décrivez les invariants et règles métier sans référence temporelle relative
--    ("migration du X", "en cours de refacto", "anciennement Y").

-- 2. Fidélité Prod : Le schéma doit rester strictement conforme à la base de
--    données réelle (Supabase) à tout moment. Ne modifiez rien à l'aveugle.

-- 3. Structure : Respectez impérativement la sectorisation par blocs
--    (-- TABLES, -- INDEX, -- FONCTIONS, -- TRIGGERS, ...).

-- 4. Logique Métier & Fonctions : Déportez la logique métier dans le backend.
--    Les fonctions SQL doivent strictement se limiter à l'orchestration
--    transactionnelle et à l'intégrité globale.
-- =============================================================================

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

-- "account_id" est le client propriétaire du commercial. Nullable : la route
-- admin de création n'en fournit pas, et une ligne à NULL reste invisible de
-- tous les tenants puisque toute lecture filtre dessus.
CREATE TABLE IF NOT EXISTS "commercial_accounts" (
    "id" UUID REFERENCES "users" ("id") ON DELETE CASCADE PRIMARY KEY,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "account_id" UUID REFERENCES "client_accounts"("id") ON DELETE CASCADE,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "projects" (
	"id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
	"account_id" UUID NOT NULL REFERENCES "client_accounts"("id") ON DELETE CASCADE,
	"project_name" TEXT NOT NULL,
	"project_slug" TEXT NOT NULL UNIQUE,
	"status" TEXT DEFAULT 'active',
	"calling_mode" TEXT NOT NULL DEFAULT 'ringover' CHECK ("calling_mode" IN ('ringover', 'browser_recording')),
	"custom_fields" JSONB, -- bien réfléchir aux propriétés propres des leads du projet avant d'insérer un projet, format JSON avec clés de propriétés aux valeurs vides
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
	"project_id" UUID NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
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
	"is_default" BOOLEAN NOT NULL DEFAULT FALSE,
	"design" JSONB,
	"default_line_items" JSONB NOT NULL DEFAULT '[]'::jsonb,
	"logo_path" TEXT,
    "logo_mime_type" TEXT,
	"cover_image_path" TEXT,
	"signature_strong_threshold_amount" NUMERIC NULL CHECK (
		"signature_strong_threshold_amount" IS NULL OR "signature_strong_threshold_amount" >= 0
	),
	"updated_by" UUID REFERENCES "users"("id") ON DELETE SET NULL,
	"created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
	"updated_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS quote_templates_one_default_per_project
	ON quote_templates(project_id) WHERE is_default = TRUE;
CREATE UNIQUE INDEX IF NOT EXISTS quote_templates_project_name_unique
	ON quote_templates(project_id, lower(name));

CREATE TABLE IF NOT EXISTS "mail_templates" (
	"id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
	"project_id" UUID NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
	"template_kind" TEXT NOT NULL CHECK ("template_kind" IN ('quote', 'followup')),
	"name" TEXT NOT NULL,
	"subject" TEXT NOT NULL,
	"html_content" TEXT NOT NULL,
	"text_content" TEXT,
	"variable_definitions" JSONB NOT NULL DEFAULT '[]'::jsonb,
	"updated_by" UUID REFERENCES "users"("id") ON DELETE SET NULL,
	"created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
	"updated_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
	CONSTRAINT mail_templates_project_kind_unique UNIQUE ("project_id", "template_kind")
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
	"lead_status" TEXT DEFAULT 'nouveau', -- valeurs : nouveau, en_qualification, devis_a_envoyer, a_recontacter, devis_envoyé, a_repondu, a_relancer, acquis, perdu
	"scoring" INTEGER,
	"est_priorite" BOOLEAN DEFAULT false,
	"is_email_bienvenue_sent" BOOLEAN DEFAULT false,
	"custom_fields_value" JSONB,
	"created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
	"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
	"version" BIGINT NOT NULL DEFAULT 1,
	"treatment_commercial_id" UUID REFERENCES "commercial_accounts"("id") ON DELETE SET NULL,
	"treatment_started_at" TIMESTAMP WITH TIME ZONE,
	"treatment_expires_at" TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS "appointments" (
	"id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	"project_id" UUID NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
	"qualified_lead_id" UUID NOT NULL REFERENCES "qualified_leads"("id") ON DELETE CASCADE,
	"commercial_id" UUID REFERENCES "commercial_accounts"("id") ON DELETE SET NULL,
	"appointment_type" TEXT NOT NULL CHECK ("appointment_type" IN ('rdv_decouverte', 'rdv', 'rdv_closing')),
	"title" TEXT NOT NULL,
	"description" TEXT,
	"start_at" TIMESTAMPTZ NOT NULL,
	"end_at" TIMESTAMPTZ NOT NULL,
	"timezone" TEXT NOT NULL DEFAULT 'UTC',
	"location" TEXT,
	"meeting_url" TEXT,
	"status" TEXT NOT NULL DEFAULT 'planned' CHECK ("status" IN ('planned', 'confirmed', 'completed', 'cancelled', 'no_show')),
	"external_provider" TEXT CHECK ("external_provider" IN ('google')),
	"external_calendar_id" TEXT,
	"external_event_id" TEXT,
	"external_html_link" TEXT,
	"sync_status" TEXT NOT NULL DEFAULT 'not_synced' CHECK ("sync_status" IN ('not_synced', 'pending', 'synced', 'error')),
	"sync_error" TEXT,
	"version" BIGINT NOT NULL DEFAULT 1,
	"created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	"updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	CONSTRAINT "appointments_time_range_check" CHECK ("end_at" > "start_at")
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
	"devis_status" TEXT DEFAULT 'brouillon', -- valeurs : brouillon, envoyé, signé, refusé, payé
	"paid_amount" NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK ("paid_amount" >= 0),
	"payment_status" TEXT NOT NULL DEFAULT 'unpaid' CHECK ("payment_status" IN ('unpaid', 'partial', 'paid')),
	"last_payment_at" TIMESTAMPTZ,
	"sent_at" TIMESTAMPTZ,
	"valid_until" TIMESTAMPTZ,
	"reponse" TEXT,
	"reponse_date" TIMESTAMPTZ,
	"signed_at" TIMESTAMPTZ,
	"stripe_payment_link" TEXT,
	"pdf_url" TEXT,
	"document_path" TEXT,
	"public_token_hash" TEXT,
	"public_token_encrypted" TEXT,
	"public_token_expires_at" TIMESTAMPTZ,
	"public_viewed_at" TIMESTAMPTZ,
	"public_accepted_at" TIMESTAMPTZ,
	"public_rejected_at" TIMESTAMPTZ,
	"public_rejection_reason" TEXT,
	-- Refus enregistré côté commercial, distinct du refus via le lien public.
	-- Déclarées jusqu'ici uniquement dans backend/src/devis/public/quote-public.sql.
	"rejected_at" TIMESTAMPTZ,
	"rejection_reason" TEXT,
	"line_items" JSONB,
	"template_snapshot" JSONB,
	"quote_template_id" UUID REFERENCES "quote_templates"("id") ON DELETE SET NULL,
    "offer_name" TEXT,
    "introduction" TEXT,
    "terms" TEXT,
    "validity_days" INT,
	"updated_at" TIMESTAMP WITH TIME ZONE NULL DEFAULT NOW() ,
	"updated_by" UUID REFERENCES "users"("id") ON DELETE SET NULL,
	"created_by" UUID REFERENCES "users"("id") ON DELETE SET NULL,
	"created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Versements manuels. Le cumul est aussi projeté dans `devis` pour rendre le
-- tableau opérationnel frontend rapide, sans ajouter de colonne Kanban.
CREATE TABLE IF NOT EXISTS "quote_payments" (
	"id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
	"devis_id" UUID NOT NULL REFERENCES "devis"("id") ON DELETE CASCADE,
	"amount" NUMERIC(14, 2) NOT NULL CHECK ("amount" > 0),
	"currency" TEXT NOT NULL,
	"paid_at" TIMESTAMPTZ NOT NULL,
	"method" TEXT NOT NULL CHECK ("method" IN ('bank_transfer', 'card', 'cash', 'check', 'other')),
	"reference" TEXT,
	"note" TEXT,
	"recorded_by" UUID REFERENCES "users"("id") ON DELETE SET NULL,
	"request_id" UUID NOT NULL UNIQUE,
	"created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE "quote_payments" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access" ON "quote_payments";
CREATE POLICY "Service role full access" ON "quote_payments"
	FOR ALL TO service_role USING (true) WITH CHECK (true);

-- table d'association "Interactions" pour suivre les interactions entre commercial et lead (commentaires, appels, messages), la clé étrangère vers commercial doit être nullable pour ne pas se limiter aux actions commerciales
CREATE TABLE IF NOT EXISTS "interactions" (
	"id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
	"qualified_lead_id" UUID NOT NULL REFERENCES "qualified_leads"("id") ON DELETE RESTRICT,
	"commercial_id" UUID NULL REFERENCES "commercial_accounts"("id") ON DELETE SET NULL,
		"devis_id" UUID NULL REFERENCES "devis"("id") ON DELETE SET NULL,
		"appointment_id" UUID NULL REFERENCES "appointments"("id") ON DELETE SET NULL,
	"type" TEXT NOT NULL, -- ex: commentaire, appel, rappel, message, changement_statut, rdv_closing, rdv_découverte, rdv, reponse_devis, consultation_devis
	"canal" TEXT, -- ex: gmail, whatsapp, sms
	"auteur_type" TEXT NOT NULL, -- ex: commercial, système, ...
	"contenu" TEXT,
	"date_planifiee" TIMESTAMPTZ, -- tout dates futurs, ex: date de rappel, date de rdv
	"duree_appel" INT,
	"statut_communication" TEXT, -- ex: a_repondu, envoyé, nrp, messagerie, non_attribué
	"created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "call_recordings" (
	"id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
	"project_id" UUID NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
	"qualified_lead_id" UUID NOT NULL REFERENCES "qualified_leads"("id") ON DELETE CASCADE,
	"commercial_id" UUID NOT NULL REFERENCES "commercial_accounts"("id") ON DELETE CASCADE,
	"interaction_id" UUID NULL REFERENCES "interactions"("id") ON DELETE SET NULL,
	"storage_path" TEXT NULL UNIQUE,
	"mime_type" TEXT NULL,
	"size_bytes" BIGINT NULL CHECK ("size_bytes" IS NULL OR "size_bytes" >= 0),
	"duration_seconds" INT NOT NULL DEFAULT 0 CHECK ("duration_seconds" >= 0),
	"status" TEXT NOT NULL DEFAULT 'pending' CHECK ("status" IN ('pending', 'uploaded', 'failed')),
	"expires_at" TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '90 days'),
	"created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	"updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Signature électronique interne des devis.
-- Un processus par devis. `project_id` est dénormalisé : `devis` n'en porte pas,
-- et joindre qualified_leads à chaque lecture d'une table de preuve serait coûteux.
CREATE TABLE IF NOT EXISTS "quote_signatures" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "devis_id" UUID NOT NULL UNIQUE REFERENCES "devis"("id") ON DELETE CASCADE,
    "project_id" UUID NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
    "status" TEXT NOT NULL DEFAULT 'pending'
        CHECK ("status" IN ('pending', 'identified', 'otp_sent', 'signed', 'refused', 'expired', 'legacy')),
    -- Identité déclarée, figée au moment de la signature.
    "signer_full_name" TEXT,
    "signer_role" TEXT,
    "signer_email" TEXT,
    "signer_phone_last4" TEXT,
    -- `consent_text` conserve le texte exact affiché : sans lui, impossible de
    -- prouver à quoi le signataire a consenti.
    "consent_text" TEXT,
    "handwritten_mention" TEXT,
    "signature_image_path" TEXT,
    -- Empreintes des trois documents de la chaîne probatoire.
    "source_document_path" TEXT,
    "source_document_sha256" TEXT,
    "signed_document_path" TEXT,
    "signed_document_sha256" TEXT,
    "evidence_document_path" TEXT,
    "evidence_document_sha256" TEXT,
    -- Second facteur. Le code n'est jamais stocké en clair : bcrypt, comme les
    -- refresh tokens (auth.service.ts), le sel est embarqué dans le hash.
    "otp_hash" TEXT,
    "otp_expires_at" TIMESTAMPTZ,
    "otp_attempts" INT NOT NULL DEFAULT 0,
    "otp_sent_count" INT NOT NULL DEFAULT 0,
    "otp_channel" TEXT CHECK ("otp_channel" IS NULL OR "otp_channel" IN ('email', 'sms')),
    -- Horodatage RFC 3161. Jeton stocké opaque : c'est lui la preuve.
    "signed_at" TIMESTAMPTZ,
    "tsa_token" TEXT,
    "tsa_authority" TEXT,
    "tsa_generated_at" TIMESTAMPTZ,
    -- Ancre de la chaîne d'audit : hash du dernier événement journalisé.
    "events_head_hash" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Journal d'audit chaîné. ON DELETE RESTRICT volontaire : on ne détruit pas une
-- preuve en supprimant le processus qui l'a produite.
CREATE TABLE IF NOT EXISTS "quote_signature_events" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "signature_id" UUID NOT NULL REFERENCES "quote_signatures"("id") ON DELETE RESTRICT,
    "sequence" INT NOT NULL,
    "type" TEXT NOT NULL CHECK ("type" IN (
        'link_generated', 'email_sent', 'document_viewed', 'document_downloaded',
        'identity_declared', 'otp_requested', 'otp_failed', 'otp_validated',
        'consent_given', 'signature_applied', 'evidence_sealed', 'timestamped',
        'timestamp_skipped', 'refused', 'legacy_acceptance'
    )),
    "occurred_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "ip" INET,
    "user_agent" TEXT,
    "payload" JSONB NOT NULL DEFAULT '{}'::JSONB,
    -- hash = sha256(sequence | type | occurred_at | ip | user_agent |
    -- canonical(payload) | previous_hash). Toute réécriture d'un événement casse
    -- la chaîne de tous les suivants.
    "previous_hash" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    CONSTRAINT "uq_quote_signature_events_sequence" UNIQUE ("signature_id", "sequence")
);

-- CREATE TABLE IF NOT EXISTS "reponses" (
--	"id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
--	"devis_id" UUID NOT NULL REFERENCES "devis"("id") ON DELETE CASCADE,
--	"canal" TEXT, -- valeurs : gmail, whatsapp, ...
--	"received_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW() 
-- );
-- CREATE TABLE IF NOT EXISTS "rdv" (
--    "id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
--    "qualified_lead_id" UUID NOT NULL REFERENCES "qualified_leads"("id") ON DELETE CASCADE,
--    "commercial_id" UUID REFERENCES "commercial_accounts"("id") ON DELETE SET NULL,
--   "title" TEXT NOT NULL,
--    "description" TEXT,
--    "start_time" TIMESTAMPTZ NOT NULL,
--    "end_time" TIMESTAMPTZ NOT NULL,
--    "meeting_link" TEXT,
--    "status" TEXT DEFAULT 'planifie', -- 'planifie', 'confirme', 'effectue', 'no_show', 'annule'
--    "cancel_reason" TEXT,
--    "created_at" TIMESTAMPTZ DEFAULT NOW(),
--    "updated_at" TIMESTAMPTZ DEFAULT NOW()
--);

-- Plan de relance propre à chaque projet. Aucun délai n'est codé en dur : les
-- étapes sont créées, ordonnées et modifiées depuis le portail client.
CREATE TABLE IF NOT EXISTS "follow_up_policies" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "project_id" UUID NOT NULL UNIQUE REFERENCES "projects"("id") ON DELETE CASCADE,
    "is_active" BOOLEAN NOT NULL DEFAULT FALSE,
    "approval_required" BOOLEAN NOT NULL DEFAULT TRUE CHECK ("approval_required"),
    "send_time" TIME NOT NULL DEFAULT '09:00',
    "timezone" TEXT NOT NULL DEFAULT 'Europe/Paris',
    "updated_by" UUID REFERENCES "users"("id") ON DELETE SET NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "follow_up_policy_steps" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "policy_id" UUID NOT NULL REFERENCES "follow_up_policies"("id") ON DELETE CASCADE,
    "position" INTEGER NOT NULL CHECK ("position" > 0),
    "delay_days" INTEGER NOT NULL CHECK ("delay_days" BETWEEN 1 AND 365),
    "label" TEXT NOT NULL CHECK (char_length(trim("label")) BETWEEN 1 AND 80),
    "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT "follow_up_steps_policy_position_unique" UNIQUE ("policy_id", "position"),
    CONSTRAINT "follow_up_steps_policy_delay_unique" UNIQUE ("policy_id", "delay_days")
);

-- Une occurrence concrète par devis et par étape. Le cron ne fait que rendre
-- l'occurrence validable ; l'envoi Gmail nécessite toujours un commercial.
CREATE TABLE IF NOT EXISTS "relances" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "project_id" UUID NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
    "devis_id" UUID NOT NULL REFERENCES "devis"("id") ON DELETE CASCADE,
    "policy_id" UUID REFERENCES "follow_up_policies"("id") ON DELETE SET NULL,
    "policy_step_id" UUID REFERENCES "follow_up_policy_steps"("id") ON DELETE SET NULL,
    "step_label" TEXT NOT NULL,
    "delay_days" INTEGER,
    "scheduled_at" TIMESTAMPTZ NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'scheduled' CHECK (
        "status" IN ('scheduled', 'pending_approval', 'sending', 'sent', 'skipped', 'cancelled')
    ),
    "validated_by" UUID REFERENCES "users"("id") ON DELETE SET NULL,
    "validated_at" TIMESTAMPTZ,
    "sent_at" TIMESTAMPTZ,
    "skipped_at" TIMESTAMPTZ,
    "skip_reason" TEXT,
    "last_error" TEXT,
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
CREATE TABLE IF NOT EXISTS public.mail_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK (provider IN ('GMAIL', 'OUTLOOK')),
    email TEXT NOT NULL,
    encrypted_refresh_token TEXT NOT NULL,
    connection_status TEXT NOT NULL DEFAULT 'connected'
        CHECK (connection_status IN ('connected', 'reconnect_required')),
    last_verified_at TIMESTAMP WITH TIME ZONE,
    last_error TEXT,
    granted_scopes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,

    -- Une même adresse ne peut être connectée qu'une fois par fournisseur.
    CONSTRAINT unique_user_provider_email UNIQUE (user_id, provider, email)
);

CREATE TABLE IF NOT EXISTS public.mail_account_assignments (
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    usage TEXT NOT NULL CHECK (
        usage IN ('general', 'quotes', 'follow_ups', 'calendar')
    ),
    mail_account_id UUID NOT NULL REFERENCES public.mail_accounts(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    PRIMARY KEY (user_id, usage)
);

CREATE TABLE IF NOT EXISTS public.project_mail_account_assignments (
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    usage TEXT NOT NULL CHECK (
        usage IN ('general', 'quotes', 'follow_ups', 'calendar')
    ),
    mail_account_id UUID NOT NULL REFERENCES public.mail_accounts(id) ON DELETE CASCADE,
    configured_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    PRIMARY KEY (project_id, usage)
);

CREATE TABLE IF NOT EXISTS public.project_services (
    id UUID NOT NULL DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL,
    name TEXT NOT NULL,
    description TEXT NULL,
    unit_price_ht NUMERIC NOT NULL,
    currency TEXT NOT NULL DEFAULT 'EUR'::TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID NULL,
    updated_by UUID NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT project_services_pkey PRIMARY KEY (id),
    CONSTRAINT project_services_created_by_fkey
        FOREIGN KEY (created_by) REFERENCES public.users (id) ON DELETE SET NULL,
    CONSTRAINT project_services_project_id_fkey
        FOREIGN KEY (project_id) REFERENCES public.projects (id) ON DELETE CASCADE,
    CONSTRAINT project_services_updated_by_fkey
        FOREIGN KEY (updated_by) REFERENCES public.users (id) ON DELETE SET NULL,
    CONSTRAINT project_services_unit_price_ht_check CHECK (unit_price_ht >= 0)
);

-- =============================================================================
-- DONNÉES DE RÉFÉRENCE
-- =============================================================================

INSERT INTO roles (role_name)
VALUES
  ('admin'),
  ('client'),
  ('commercial')
ON CONFLICT (role_name) DO NOTHING;

-- =============================================================================
-- INDEX
-- =============================================================================

CREATE INDEX IF NOT EXISTS "idx_commercial_projects_project" ON "commercial_projects"("project_id");
-- Liste des commerciaux d'un client, actifs d'abord (portail client).
CREATE INDEX IF NOT EXISTS "idx_commercial_accounts_account" ON "commercial_accounts"("account_id", "is_active");
CREATE INDEX IF NOT EXISTS "idx_devis_qualified_lead_id" ON "devis"("qualified_lead_id");
CREATE UNIQUE INDEX IF NOT EXISTS "devis_public_token_hash_idx"
	ON "devis" ("public_token_hash")
	WHERE "public_token_hash" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "uq_devis_generated_draft_per_lead"
	ON "devis"("qualified_lead_id")
	WHERE "devis_status" = 'brouillon' AND "document_path" IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_devis_status_created_at ON devis (devis_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quote_payments_quote_paid_at ON quote_payments (devis_id, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_devis_payment_follow_up ON devis (payment_status, last_payment_at DESC)
	WHERE devis_status IN ('signé', 'payé');

-- Index pour accélérer les recherches par statut Make.
-- Cet index est protégé par IF NOT EXISTS pour garantir l'idempotence du script.
CREATE INDEX IF NOT EXISTS idx_make_automations_status ON public.make_automations(last_status);
CREATE INDEX IF NOT EXISTS idx_automation_logs_timestamp_utc ON automation_logs (timestamp_utc);
CREATE INDEX IF NOT EXISTS idx_automation_logs_scenario_id ON automation_logs (scenario_id);
-- Vue journée du portail client : logs d'un scénario sur une plage horaire.
CREATE INDEX IF NOT EXISTS idx_automation_logs_scenario_timestamp ON automation_logs (scenario_id, timestamp_utc);
-- Résolution d'un scénario par son projet (isolation tenant).
CREATE INDEX IF NOT EXISTS idx_make_automations_project ON public.make_automations (project_id);
CREATE INDEX IF NOT EXISTS "idx_qualified_leads_project_status" ON "qualified_leads"("project_id", "lead_status");
CREATE INDEX IF NOT EXISTS "idx_qualified_leads_treatment_expiry"
	ON "qualified_leads"("treatment_expires_at")
	WHERE "treatment_commercial_id" IS NOT NULL;
-- Présent en base. Redondant avec l'index unique quote_templates_project_id_key
-- qui couvre déjà project_id : candidat à la suppression.
CREATE INDEX IF NOT EXISTS idx_quote_templates_project ON quote_templates (project_id);

-- Index trigram pour accélérer la recherche par nom/email (ILIKE '%terme%') du kanban
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS idx_qualified_leads_full_name_trgm ON qualified_leads USING gin (full_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_qualified_leads_email_trgm ON qualified_leads USING gin (email gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_interaction_lead_created ON interactions(qualified_lead_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_interaction_type ON interactions(type);
CREATE INDEX IF NOT EXISTS idx_project_services_project_active
	ON public.project_services (project_id, is_active);
CREATE INDEX IF NOT EXISTS idx_mail_account_assignments_account
	ON public.mail_account_assignments(mail_account_id);
CREATE INDEX IF NOT EXISTS idx_project_mail_accounts_account
	ON public.project_mail_account_assignments(mail_account_id);
CREATE INDEX IF NOT EXISTS idx_appointments_project_start
	ON public.appointments(project_id, start_at);
CREATE INDEX IF NOT EXISTS idx_appointments_lead_start
	ON public.appointments(qualified_lead_id, start_at DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_commercial_start
	ON public.appointments(commercial_id, start_at)
	WHERE status IN ('planned', 'confirmed');
CREATE UNIQUE INDEX IF NOT EXISTS uq_appointments_external_event
	ON public.appointments(external_provider, external_calendar_id, external_event_id)
	WHERE external_event_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_interactions_appointment
	ON public.interactions(appointment_id)
	WHERE appointment_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "relances_quote_step_unique"
    ON "relances" ("devis_id", "policy_step_id")
    WHERE "policy_step_id" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "relances_project_status_scheduled_idx"
    ON "relances" ("project_id", "status", "scheduled_at");
CREATE INDEX IF NOT EXISTS "follow_up_steps_policy_position_idx"
    ON "follow_up_policy_steps" ("policy_id", "position");

CREATE INDEX IF NOT EXISTS idx_quote_signatures_project_status
	ON quote_signatures USING BTREE (project_id, status);
CREATE INDEX IF NOT EXISTS idx_quote_signature_events_signature
	ON quote_signature_events USING BTREE (signature_id, sequence);

-- =============================================================================
-- FONCTIONS
-- =============================================================================

-- Garantit atomiquement qu'un seul modèle de devis est le modèle par défaut.
CREATE OR REPLACE FUNCTION quote_template_set_default(
  p_project_id UUID,
  p_template_id UUID
) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM quote_templates
    WHERE id = p_template_id AND project_id = p_project_id
  ) THEN
    RAISE EXCEPTION 'Template introuvable pour ce projet';
  END IF;
  UPDATE quote_templates
  SET is_default = (id = p_template_id), updated_at = NOW()
  WHERE project_id = p_project_id;
END;
$$;

CREATE OR REPLACE FUNCTION follow_up_replace_policy(
    p_project_id UUID,
    p_is_active BOOLEAN,
    p_send_time TIME,
    p_timezone TEXT,
    p_steps JSONB,
    p_user_id UUID
)
RETURNS UUID LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_policy_id UUID;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = p_timezone) THEN
        RAISE EXCEPTION 'Fuseau horaire invalide' USING ERRCODE = '22023';
    END IF;
    IF p_is_active AND jsonb_array_length(p_steps) = 0 THEN
        RAISE EXCEPTION 'Une politique active doit contenir au moins une étape' USING ERRCODE = '22023';
    END IF;

    INSERT INTO follow_up_policies (
        project_id, is_active, approval_required, send_time, timezone, updated_by
    ) VALUES (p_project_id, p_is_active, TRUE, p_send_time, p_timezone, p_user_id)
    ON CONFLICT (project_id) DO UPDATE SET
        is_active = EXCLUDED.is_active,
        send_time = EXCLUDED.send_time,
        timezone = EXCLUDED.timezone,
        updated_by = EXCLUDED.updated_by,
        updated_at = NOW()
    RETURNING id INTO v_policy_id;

    UPDATE relances SET status = 'cancelled',
        skip_reason = 'Plan de relance reconfiguré', updated_at = NOW()
    WHERE policy_id = v_policy_id
      AND status IN ('scheduled', 'pending_approval', 'sending');
    DELETE FROM follow_up_policy_steps WHERE policy_id = v_policy_id;
    INSERT INTO follow_up_policy_steps (policy_id, position, delay_days, label, is_active)
    SELECT v_policy_id, step.position, step.delay_days, trim(step.label), TRUE
    FROM jsonb_to_recordset(p_steps)
        AS step(position INTEGER, delay_days INTEGER, label TEXT)
    ORDER BY step.position;
    RETURN v_policy_id;
END;
$$;

-- Matérialise les étapes des devis envoyés, ouvre celles arrivées à échéance
-- et annule les suivantes dès qu'une réponse termine le cycle.
-- Gère les relances (notamment leur création) en mode cron BDD
CREATE OR REPLACE FUNCTION follow_up_refresh_queue()
RETURNS TABLE (follow_up_id UUID, lead_id UUID, quote_id UUID)
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    INSERT INTO relances (
        project_id, devis_id, policy_id, policy_step_id, step_label,
        delay_days, scheduled_at, status
    )
    SELECT ql.project_id, d.id, p.id, s.id, s.label, s.delay_days,
        (
            date_trunc('day', d.sent_at AT TIME ZONE p.timezone)
            + make_interval(days => s.delay_days)
            + (p.send_time - TIME '00:00')
        ) AT TIME ZONE p.timezone,
        'scheduled'
    FROM devis d
    JOIN qualified_leads ql ON ql.id = d.qualified_lead_id
    JOIN follow_up_policies p ON p.project_id = ql.project_id AND p.is_active
    JOIN follow_up_policy_steps s ON s.policy_id = p.id AND s.is_active
    WHERE d.sent_at IS NOT NULL
      AND d.devis_status = 'envoyé'
      AND ql.lead_status IN ('devis_envoyé', 'a_relancer')
    ON CONFLICT (devis_id, policy_step_id) WHERE policy_step_id IS NOT NULL
    DO NOTHING;

    UPDATE relances r SET status = 'cancelled',
        skip_reason = 'Cycle commercial terminé ou devis ayant reçu une réponse',
        updated_at = NOW()
    FROM devis d JOIN qualified_leads ql ON ql.id = d.qualified_lead_id
    WHERE r.devis_id = d.id
      AND r.status IN ('scheduled', 'pending_approval', 'sending')
      AND (d.devis_status IN ('signé', 'refusé', 'payé')
           OR ql.lead_status IN ('a_repondu', 'acquis', 'perdu'));

    UPDATE relances SET status = 'pending_approval', updated_at = NOW()
    WHERE status = 'scheduled' AND scheduled_at <= NOW();

    RETURN QUERY SELECT r.id, ql.id, d.id
    FROM relances r
    JOIN devis d ON d.id = r.devis_id
    JOIN qualified_leads ql ON ql.id = d.qualified_lead_id
    WHERE r.status IN ('pending_approval', 'sending', 'sent', 'skipped')
      AND ql.lead_status = 'devis_envoyé';
END;
$$;

CREATE OR REPLACE FUNCTION follow_up_claim(p_follow_up_id UUID, p_user_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_claimed UUID;
BEGIN
    UPDATE relances SET status = 'sending', validated_by = p_user_id,
        validated_at = NOW(), attempt_count = attempt_count + 1,
        last_error = NULL, updated_at = NOW()
    WHERE id = p_follow_up_id AND status = 'pending_approval'
    RETURNING id INTO v_claimed;
    RETURN v_claimed IS NOT NULL;
END;
$$;

-- Finalisation et interaction sont dans la même transaction. L'e-mail Gmail
-- est envoyé avant cet appel, après réservation de l'occurrence par claim.
CREATE OR REPLACE FUNCTION follow_up_mark_sent(
    p_follow_up_id UUID, p_user_id UUID, p_subject TEXT, p_body TEXT
)
RETURNS VOID LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_task relances%ROWTYPE; v_lead_id UUID;
BEGIN
    SELECT * INTO v_task FROM relances WHERE id = p_follow_up_id FOR UPDATE;
    IF NOT FOUND OR v_task.validated_by <> p_user_id THEN
        RAISE EXCEPTION 'Relance non réservable ou déjà traitée' USING ERRCODE = 'P0003';
    END IF;
    IF v_task.status = 'sent' THEN RETURN; END IF;
    IF v_task.status <> 'sending' THEN
        RAISE EXCEPTION 'Relance non réservable ou déjà traitée' USING ERRCODE = 'P0003';
    END IF;
    SELECT qualified_lead_id INTO v_lead_id FROM devis WHERE id = v_task.devis_id;
    UPDATE relances SET status = 'sent', sent_at = NOW(), updated_at = NOW()
    WHERE id = p_follow_up_id;
    INSERT INTO interactions (
        qualified_lead_id, commercial_id, devis_id, type, auteur_type,
        canal, contenu, statut_communication
    ) VALUES (
        v_lead_id, p_user_id, v_task.devis_id, 'relance', 'commercial',
        'gmail', 'Objet : ' || p_subject || E'\n\n' || p_body, 'envoyé'
    );
END;
$$;

-- Une réponse ou une résolution du devis arrête immédiatement les échéances
-- restantes. Le cron conserve ce contrôle en défense supplémentaire.
CREATE OR REPLACE FUNCTION follow_up_cancel_on_quote_resolution()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    IF NEW.devis_status IN ('signé', 'refusé', 'payé')
       AND NEW.devis_status IS DISTINCT FROM OLD.devis_status THEN
        UPDATE relances
        SET status = 'cancelled',
            skip_reason = 'Devis ayant reçu une réponse ou cycle commercial terminé',
            updated_at = NOW()
        WHERE devis_id = NEW.id
          AND status IN ('scheduled', 'pending_approval', 'sending');
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION follow_up_cancel_on_lead_resolution()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    IF NEW.lead_status IN ('a_repondu', 'acquis', 'perdu')
       AND NEW.lead_status IS DISTINCT FROM OLD.lead_status THEN
        UPDATE relances r
        SET status = 'cancelled',
            skip_reason = 'Réponse reçue ou cycle commercial terminé',
            updated_at = NOW()
        FROM devis d
        WHERE d.id = r.devis_id
          AND d.qualified_lead_id = NEW.id
          AND r.status IN ('scheduled', 'pending_approval', 'sending');
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION qualified_leads_touch_version()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    NEW.updated_at := NOW();
    IF NEW.version = OLD.version THEN
        NEW.version := OLD.version + 1;
    END IF;
    RETURN NEW;
END;
$$;

-- Une consultation publique et son interaction sont enregistrées ensemble.
-- Le verrou sur `public_viewed_at` empêche les doublons lors des rafraîchissements.
CREATE OR REPLACE FUNCTION record_public_quote_consultation(
	p_quote_id UUID,
	p_viewed_at TIMESTAMPTZ
)
RETURNS BOOLEAN LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
	v_lead_id UUID;
	v_quote_number TEXT;
BEGIN
	UPDATE devis
	SET public_viewed_at = p_viewed_at
	WHERE id = p_quote_id
		AND public_viewed_at IS NULL
	RETURNING qualified_lead_id, devis_number
	INTO v_lead_id, v_quote_number;

	IF NOT FOUND THEN
		RETURN FALSE;
	END IF;

	INSERT INTO interactions (
		qualified_lead_id,
		devis_id,
		type,
		auteur_type,
		contenu,
		created_at
	) VALUES (
		v_lead_id,
		p_quote_id,
		'consultation_devis',
		'système',
		format('Le devis %s a été consulté en ligne par le client.', v_quote_number),
		p_viewed_at
	);

	RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION kanban_acquire_lead_treatment(
    p_lead_id UUID,
    p_commercial_id UUID,
    p_ttl_seconds INTEGER DEFAULT 120
)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_acquired BOOLEAN;
BEGIN
    UPDATE qualified_leads
       SET treatment_commercial_id = p_commercial_id,
           treatment_started_at = CASE
               WHEN treatment_commercial_id = p_commercial_id
                   THEN COALESCE(treatment_started_at, NOW())
               ELSE NOW()
           END,
           treatment_expires_at = NOW() + make_interval(secs => p_ttl_seconds)
     WHERE id = p_lead_id
       AND (treatment_commercial_id IS NULL
            OR treatment_expires_at IS NULL
            OR treatment_expires_at <= NOW()
            OR treatment_commercial_id = p_commercial_id)
    RETURNING TRUE INTO v_acquired;
    RETURN COALESCE(v_acquired, FALSE);
END;
$$;

CREATE OR REPLACE FUNCTION kanban_heartbeat_lead_treatment(
    p_lead_id UUID,
    p_commercial_id UUID,
    p_ttl_seconds INTEGER DEFAULT 120
)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_renewed BOOLEAN;
BEGIN
    UPDATE qualified_leads
       SET treatment_expires_at = NOW() + make_interval(secs => p_ttl_seconds)
     WHERE id = p_lead_id
       AND treatment_commercial_id = p_commercial_id
       AND treatment_expires_at > NOW()
    RETURNING TRUE INTO v_renewed;
    RETURN COALESCE(v_renewed, FALSE);
END;
$$;

CREATE OR REPLACE FUNCTION kanban_release_lead_treatment(
    p_lead_id UUID,
    p_commercial_id UUID
)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_released BOOLEAN;
BEGIN
    UPDATE qualified_leads
       SET treatment_commercial_id = NULL,
           treatment_started_at = NULL,
           treatment_expires_at = NULL
     WHERE id = p_lead_id
       AND treatment_commercial_id = p_commercial_id
    RETURNING TRUE INTO v_released;
    RETURN COALESCE(v_released, FALSE);
END;
$$;

-- Création d'un rendez-vous et de son événement d'audit dans une transaction.
CREATE OR REPLACE FUNCTION appointment_create(
    p_project_id UUID, p_lead_id UUID, p_commercial_id UUID,
    p_appointment_type TEXT, p_title TEXT, p_description TEXT,
    p_start_at TIMESTAMPTZ, p_end_at TIMESTAMPTZ, p_timezone TEXT,
    p_location TEXT, p_meeting_url TEXT, p_sync_requested BOOLEAN DEFAULT FALSE
)
RETURNS appointments LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_appointment appointments;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM qualified_leads
        WHERE id = p_lead_id AND project_id = p_project_id
    ) THEN
        RAISE EXCEPTION 'Lead introuvable dans ce projet' USING ERRCODE = 'P0002';
    END IF;
    INSERT INTO appointments (
        project_id, qualified_lead_id, commercial_id, appointment_type, title,
        description, start_at, end_at, timezone, location, meeting_url, sync_status
    ) VALUES (
        p_project_id, p_lead_id, p_commercial_id, p_appointment_type, p_title,
        p_description, p_start_at, p_end_at, p_timezone, p_location, p_meeting_url,
        CASE WHEN p_sync_requested THEN 'pending' ELSE 'not_synced' END
    ) RETURNING * INTO v_appointment;
    INSERT INTO interactions (
        qualified_lead_id, commercial_id, appointment_id, type, auteur_type,
        contenu, date_planifiee, statut_communication
    ) VALUES (
        p_lead_id, p_commercial_id, v_appointment.id, p_appointment_type,
        'commercial', p_description, p_start_at, 'planifié'
    );
    RETURN v_appointment;
END;
$$;

CREATE OR REPLACE FUNCTION appointment_update(
    p_appointment_id UUID, p_commercial_id UUID, p_expected_version BIGINT,
    p_appointment_type TEXT, p_title TEXT, p_description TEXT,
    p_start_at TIMESTAMPTZ, p_end_at TIMESTAMPTZ, p_timezone TEXT,
    p_location TEXT, p_meeting_url TEXT
)
RETURNS appointments LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_appointment appointments;
BEGIN
    UPDATE appointments
       SET appointment_type = p_appointment_type, title = p_title,
           description = p_description, start_at = p_start_at, end_at = p_end_at,
           timezone = p_timezone, location = p_location, meeting_url = p_meeting_url,
           sync_status = CASE WHEN external_event_id IS NULL THEN sync_status ELSE 'pending' END,
           sync_error = NULL, version = version + 1, updated_at = NOW()
     WHERE id = p_appointment_id AND version = p_expected_version
       AND status <> 'cancelled'
    RETURNING * INTO v_appointment;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Rendez-vous introuvable ou version obsolète' USING ERRCODE = 'P0003';
    END IF;
    INSERT INTO interactions (
        qualified_lead_id, commercial_id, appointment_id, type, auteur_type,
        contenu, date_planifiee, statut_communication
    ) VALUES (
        v_appointment.qualified_lead_id, p_commercial_id, v_appointment.id,
        v_appointment.appointment_type, 'commercial', v_appointment.description,
        v_appointment.start_at, 'replanifié'
    );
    RETURN v_appointment;
END;
$$;

CREATE OR REPLACE FUNCTION appointment_set_status(
    p_appointment_id UUID, p_commercial_id UUID, p_expected_version BIGINT,
    p_status TEXT, p_note TEXT DEFAULT NULL
)
RETURNS appointments LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_appointment appointments;
DECLARE v_label TEXT;
BEGIN
    UPDATE appointments
       SET status = p_status,
           sync_status = CASE WHEN external_event_id IS NULL THEN sync_status ELSE 'pending' END,
           sync_error = NULL, version = version + 1, updated_at = NOW()
     WHERE id = p_appointment_id AND version = p_expected_version
    RETURNING * INTO v_appointment;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Rendez-vous introuvable ou version obsolète' USING ERRCODE = 'P0003';
    END IF;
    v_label := CASE p_status
        WHEN 'cancelled' THEN 'annulé' WHEN 'completed' THEN 'effectué'
        WHEN 'no_show' THEN 'absent' WHEN 'confirmed' THEN 'confirmé'
        ELSE 'planifié' END;
    INSERT INTO interactions (
        qualified_lead_id, commercial_id, appointment_id, type, auteur_type,
        contenu, date_planifiee, statut_communication
    ) VALUES (
        v_appointment.qualified_lead_id, p_commercial_id, v_appointment.id,
        v_appointment.appointment_type, 'commercial', p_note,
        v_appointment.start_at, v_label
    );
    RETURN v_appointment;
END;
$$;

DROP FUNCTION IF EXISTS kanban_apply_transition(UUID, TEXT, JSONB, UUID, TEXT);
CREATE OR REPLACE FUNCTION kanban_apply_transition(
    p_lead_id uuid,
    p_lead_status text,
    p_interactions jsonb,
	p_quote_id uuid DEFAULT NULL,
    p_quote_status text DEFAULT NULL,
    p_commercial_id uuid DEFAULT NULL,
    p_expected_version bigint DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    v_lead qualified_leads%ROWTYPE;
BEGIN
    SELECT * INTO v_lead
      FROM qualified_leads
     WHERE id = p_lead_id
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Lead introuvable' USING ERRCODE = 'P0002';
    END IF;
    IF p_expected_version IS NOT NULL AND v_lead.version <> p_expected_version THEN
        RAISE EXCEPTION 'Version du lead obsolète' USING ERRCODE = 'P0003';
    END IF;
    IF v_lead.treatment_commercial_id IS NOT NULL
       AND v_lead.treatment_expires_at > NOW()
       AND v_lead.treatment_commercial_id <> p_commercial_id THEN
        RAISE EXCEPTION 'Lead verrouillé par un autre commercial' USING ERRCODE = 'P0004';
    END IF;

    UPDATE qualified_leads
       SET lead_status = p_lead_status
     WHERE id = p_lead_id;

	IF jsonb_array_length(p_interactions) > 0 THEN
		INSERT INTO interactions (
			qualified_lead_id, commercial_id, devis_id, type, auteur_type,
			canal, contenu, date_planifiee, duree_appel, statut_communication
		)
		SELECT
			p_lead_id, i.commercial_id, i.devis_id, i.type, i.auteur_type,
			i.canal, i.contenu, i.date_planifiee, i.duree_appel, i.statut_communication
		FROM jsonb_to_recordset(p_interactions) AS i(
			commercial_id uuid,
			devis_id uuid,
			type text,
			auteur_type text,
			canal text,
			contenu text,
			date_planifiee timestamptz,
			duree_appel int,
			statut_communication text
		);
	END IF;

	IF p_quote_id IS NOT NULL AND p_quote_status IS NOT NULL THEN
        UPDATE devis
           SET devis_status = p_quote_status,
               -- `sent_at` était déclaré et lu par les KPI mais n'était écrit
               -- nulle part. Le passage à « envoyé » est le seul moment où
               -- l'information existe. COALESCE : un retour en arrière puis un
               -- renvoi ne doit pas écraser la date du premier envoi.
               sent_at = CASE
                   WHEN p_quote_status = 'envoyé' THEN COALESCE(sent_at, NOW())
                   ELSE sent_at
               END
         WHERE id = p_quote_id
           AND qualified_lead_id = p_lead_id;
		
		IF NOT FOUND THEN
			RAISE EXCEPTION 'Devis introuvable pour ce lead' USING ERRCODE = 'P0002';
		END IF;
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_quote_signature_otp_attempts(
    p_signature_id UUID
)
RETURNS INT
LANGUAGE plpgsql
AS $$
DECLARE
    v_attempts INT;
BEGIN
    UPDATE public.quote_signatures
       SET otp_attempts = otp_attempts + 1,
           updated_at = NOW()
     WHERE id = p_signature_id
    RETURNING otp_attempts INTO v_attempts;

    IF v_attempts IS NULL THEN
        RAISE EXCEPTION 'Signature % introuvable.', p_signature_id
            USING ERRCODE = 'no_data_found';
    END IF;

    RETURN v_attempts;
END;
$$;

CREATE OR REPLACE FUNCTION public.quote_signature_events_append_only()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION
        'quote_signature_events est append-only : % interdit sur une preuve de signature.',
        TG_OP
        USING ERRCODE = 'restrict_violation';
END;
$$;

-- Écriture unique sur les colonnes probatoires : une colonne encore NULL peut
-- être renseignée, une colonne déjà renseignée ne change plus. Le scellement se
-- faisant en deux UPDATE dont le second a lieu alors que le statut vaut déjà
-- 'signed', une règle indexée sur le statut bloquerait les signatures légitimes.
CREATE OR REPLACE FUNCTION public.quote_signatures_freeze_evidence()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_column TEXT;
BEGIN
    -- Les chemins sont gelés au même titre que les empreintes : garder
    -- l'empreinte intacte en faisant pointer le chemin sur un autre fichier
    -- reviendrait au même résultat pour qui veut substituer un document.
    v_column := CASE
        WHEN OLD.source_document_sha256 IS NOT NULL
             AND NEW.source_document_sha256 IS DISTINCT FROM OLD.source_document_sha256
            THEN 'source_document_sha256'
        WHEN OLD.source_document_path IS NOT NULL
             AND NEW.source_document_path IS DISTINCT FROM OLD.source_document_path
            THEN 'source_document_path'
        WHEN OLD.signed_document_sha256 IS NOT NULL
             AND NEW.signed_document_sha256 IS DISTINCT FROM OLD.signed_document_sha256
            THEN 'signed_document_sha256'
        WHEN OLD.signed_document_path IS NOT NULL
             AND NEW.signed_document_path IS DISTINCT FROM OLD.signed_document_path
            THEN 'signed_document_path'
        WHEN OLD.evidence_document_sha256 IS NOT NULL
             AND NEW.evidence_document_sha256 IS DISTINCT FROM OLD.evidence_document_sha256
            THEN 'evidence_document_sha256'
        WHEN OLD.evidence_document_path IS NOT NULL
             AND NEW.evidence_document_path IS DISTINCT FROM OLD.evidence_document_path
            THEN 'evidence_document_path'
        ELSE NULL
    END;

    IF v_column IS NOT NULL THEN
        RAISE EXCEPTION
            'quote_signatures.% est scellee : une piece probatoire ne se reecrit pas (signature %).',
            v_column, OLD.id
            USING ERRCODE = 'restrict_violation';
    END IF;

    RETURN NEW;
END;
$$;

-- Les mutations sont publiées dans un canal Supabase privé. Le backend est le
-- seul abonné à ce canal et retransmet ensuite les événements via SSE aux
-- commerciaux autorisés sur le projet.
CREATE OR REPLACE FUNCTION kanban_broadcast_lead_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, realtime AS $$
DECLARE
    v_project_id UUID;
    v_lead_id UUID;
    v_version BIGINT;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_project_id := OLD.project_id;
        v_lead_id := OLD.id;
        v_version := OLD.version;
    ELSE
        v_project_id := NEW.project_id;
        v_lead_id := NEW.id;
        v_version := NEW.version;
    END IF;

    PERFORM realtime.send(
        jsonb_build_object(
            'entity', 'lead',
            'operation', lower(TG_OP),
            'projectId', v_project_id,
            'leadId', v_lead_id,
            'previousStatus', CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE OLD.lead_status END,
            'nextStatus', CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE NEW.lead_status END,
            'version', v_version,
            'occurredAt', NOW()
        ),
        'kanban.changed',
        'kanban-events',
        TRUE
    );

    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION kanban_broadcast_related_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, realtime AS $$
DECLARE
    v_lead_id UUID;
    v_entity TEXT;
    v_lead qualified_leads%ROWTYPE;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_lead_id := OLD.qualified_lead_id;
    ELSE
        v_lead_id := NEW.qualified_lead_id;
    END IF;
    v_entity := CASE WHEN TG_TABLE_NAME = 'interactions' THEN 'interaction' ELSE 'quote' END;

    SELECT * INTO v_lead FROM qualified_leads WHERE id = v_lead_id;
    IF FOUND THEN
        PERFORM realtime.send(
            jsonb_build_object(
                'entity', v_entity,
                'operation', lower(TG_OP),
                'projectId', v_lead.project_id,
                'leadId', v_lead.id,
                'previousStatus', v_lead.lead_status,
                'nextStatus', v_lead.lead_status,
                'version', v_lead.version,
                'occurredAt', NOW()
            ),
            'kanban.changed',
            'kanban-events',
            TRUE
        );
    END IF;

    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION kanban_broadcast_appointment_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, realtime AS $$
DECLARE v_appointment appointments%ROWTYPE;
DECLARE v_lead qualified_leads%ROWTYPE;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_appointment := OLD;
    ELSE
        v_appointment := NEW;
    END IF;
    SELECT * INTO v_lead FROM qualified_leads
     WHERE id = v_appointment.qualified_lead_id;
    IF FOUND THEN
        PERFORM realtime.send(
            jsonb_build_object(
                'entity', 'appointment', 'operation', lower(TG_OP),
                'projectId', v_lead.project_id, 'leadId', v_lead.id,
                'previousStatus', v_lead.lead_status,
                'nextStatus', v_lead.lead_status, 'version', v_lead.version,
                'occurredAt', NOW()
            ),
            'kanban.changed', 'kanban-events', TRUE
        );
    END IF;
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
END;
$$;

-- =============================================================================
-- TRIGGERS
-- =============================================================================

DROP TRIGGER IF EXISTS trg_follow_up_cancel_on_quote_resolution ON devis;
CREATE TRIGGER trg_follow_up_cancel_on_quote_resolution
AFTER UPDATE OF devis_status ON devis
FOR EACH ROW EXECUTE FUNCTION follow_up_cancel_on_quote_resolution();

DROP TRIGGER IF EXISTS trg_follow_up_cancel_on_lead_resolution ON qualified_leads;
CREATE TRIGGER trg_follow_up_cancel_on_lead_resolution
AFTER UPDATE OF lead_status ON qualified_leads
FOR EACH ROW EXECUTE FUNCTION follow_up_cancel_on_lead_resolution();

DROP TRIGGER IF EXISTS qualified_leads_touch_version_trigger ON qualified_leads;
CREATE TRIGGER qualified_leads_touch_version_trigger
BEFORE UPDATE ON qualified_leads
FOR EACH ROW EXECUTE FUNCTION qualified_leads_touch_version();

DROP TRIGGER IF EXISTS qualified_leads_kanban_broadcast ON qualified_leads;
CREATE TRIGGER qualified_leads_kanban_broadcast
AFTER INSERT OR UPDATE OR DELETE ON qualified_leads
FOR EACH ROW EXECUTE FUNCTION kanban_broadcast_lead_change();

DROP TRIGGER IF EXISTS interactions_kanban_broadcast ON interactions;
CREATE TRIGGER interactions_kanban_broadcast
AFTER INSERT OR UPDATE OR DELETE ON interactions
FOR EACH ROW EXECUTE FUNCTION kanban_broadcast_related_change();

DROP TRIGGER IF EXISTS devis_kanban_broadcast ON devis;
CREATE TRIGGER devis_kanban_broadcast
AFTER INSERT OR UPDATE OR DELETE ON devis
FOR EACH ROW EXECUTE FUNCTION kanban_broadcast_related_change();

DROP TRIGGER IF EXISTS appointments_kanban_broadcast ON appointments;
CREATE TRIGGER appointments_kanban_broadcast
AFTER INSERT OR UPDATE OR DELETE ON appointments
FOR EACH ROW EXECUTE FUNCTION kanban_broadcast_appointment_change();

DROP TRIGGER IF EXISTS quote_signature_events_no_rewrite ON quote_signature_events;
CREATE TRIGGER quote_signature_events_no_rewrite
BEFORE UPDATE OR DELETE ON quote_signature_events
FOR EACH ROW EXECUTE FUNCTION public.quote_signature_events_append_only();

DROP TRIGGER IF EXISTS quote_signatures_evidence_no_rewrite ON quote_signatures;
CREATE TRIGGER quote_signatures_evidence_no_rewrite
BEFORE UPDATE ON quote_signatures
FOR EACH ROW EXECUTE FUNCTION public.quote_signatures_freeze_evidence();

-- =============================================================================
-- PERMISSIONS (GRANT/REVOKE)
-- =============================================================================

REVOKE ALL ON FUNCTION follow_up_replace_policy(UUID, BOOLEAN, TIME, TEXT, JSONB, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION quote_template_set_default(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION follow_up_refresh_queue() FROM PUBLIC;
REVOKE ALL ON FUNCTION follow_up_claim(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION follow_up_mark_sent(UUID, UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION follow_up_replace_policy(UUID, BOOLEAN, TIME, TEXT, JSONB, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION quote_template_set_default(UUID, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION follow_up_refresh_queue() TO service_role;
GRANT EXECUTE ON FUNCTION follow_up_claim(UUID, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION follow_up_mark_sent(UUID, UUID, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION record_public_quote_consultation(UUID, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION record_public_quote_consultation(UUID, TIMESTAMPTZ) TO service_role;

REVOKE ALL ON FUNCTION kanban_acquire_lead_treatment(UUID, UUID, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION kanban_heartbeat_lead_treatment(UUID, UUID, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION kanban_release_lead_treatment(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION kanban_acquire_lead_treatment(UUID, UUID, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION kanban_heartbeat_lead_treatment(UUID, UUID, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION kanban_release_lead_treatment(UUID, UUID) TO service_role;

REVOKE ALL ON FUNCTION appointment_create(UUID, UUID, UUID, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC;
REVOKE ALL ON FUNCTION appointment_update(UUID, UUID, BIGINT, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION appointment_set_status(UUID, UUID, BIGINT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION appointment_create(UUID, UUID, UUID, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION appointment_update(UUID, UUID, BIGINT, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION appointment_set_status(UUID, UUID, BIGINT, TEXT, TEXT) TO service_role;

-- Reprise idempotente des consultations enregistrées avant cette interaction.
INSERT INTO interactions (
	qualified_lead_id,
	devis_id,
	type,
	auteur_type,
	contenu,
	created_at
)
SELECT
	quote.qualified_lead_id,
	quote.id,
	'consultation_devis',
	'système',
	format('Le devis %s a été consulté en ligne par le client.', quote.devis_number),
	quote.public_viewed_at
FROM devis AS quote
WHERE quote.public_viewed_at IS NOT NULL
	AND NOT EXISTS (
		SELECT 1
		FROM interactions AS interaction
		WHERE interaction.devis_id = quote.id
			AND interaction.type = 'consultation_devis'
	);

-- =============================================================================
-- POLITIQUES RLS
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON public.mail_accounts;
CREATE POLICY "Service role full access" ON public.mail_accounts
    FOR ALL
    USING (true)
    WITH CHECK (true);

ALTER TABLE public.mail_account_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access" ON public.mail_account_assignments;
CREATE POLICY "Service role full access" ON public.mail_account_assignments
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

ALTER TABLE public.project_mail_account_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access" ON public.project_mail_account_assignments;
CREATE POLICY "Service role full access" ON public.project_mail_account_assignments
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access" ON public.appointments;
CREATE POLICY "Service role full access" ON public.appointments
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

-- Invariant d'architecture : « aucune mutation de statut hors backend ».
-- Make/automation n'écrit qu'à l'INSERTION (états initiaux via les DEFAULT) ;
-- tout changement de `lead_status` / `devis_status` passe par le backend (couche domain/state).
--
-- Implémentation : Make se connecte via SERVICE_ROLE (contourne la RLS) et possède
-- tous les privilèges. Un garde-fou via GRANT/RLS serait inefficace sans un rôle
-- dédié à Make. Pour renforcer, créer un rôle Make distinct, puis décommenter et
-- adapter le bloc conditonnel ci-dessous en excluant les colonnes de statut.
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
-- STOCKAGE
-- =============================================================================

-- Enregistrement atomique d'un versement : verrou du devis, contrôle du solde,
-- mise à jour du résumé financier et écriture de l'activité commerciale.
CREATE OR REPLACE FUNCTION public.record_quote_payment(
  p_quote_id UUID,
  p_amount NUMERIC,
  p_paid_at TIMESTAMPTZ,
  p_method TEXT,
  p_reference TEXT,
  p_note TEXT,
  p_recorded_by UUID,
  p_request_id UUID
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_quote public.devis%ROWTYPE;
  v_existing public.quote_payments%ROWTYPE;
  v_payment public.quote_payments%ROWTYPE;
  v_paid_amount NUMERIC(14, 2);
  v_payment_status TEXT;
BEGIN
  SELECT * INTO v_existing FROM public.quote_payments WHERE request_id = p_request_id;
  IF FOUND THEN
    IF v_existing.devis_id <> p_quote_id THEN
      RAISE EXCEPTION USING ERRCODE = 'P0005', MESSAGE = 'Cette requête de paiement a déjà été utilisée.';
    END IF;
    SELECT * INTO v_quote FROM public.devis WHERE id = p_quote_id;
    RETURN jsonb_build_object('paymentId', v_existing.id, 'paidAmount', v_quote.paid_amount, 'paymentStatus', v_quote.payment_status);
  END IF;

  SELECT * INTO v_quote FROM public.devis WHERE id = p_quote_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Le devis est introuvable.';
  END IF;
  IF v_quote.devis_status NOT IN ('signé', 'payé') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0006', MESSAGE = 'Le devis doit être signé avant d’enregistrer un paiement.';
  END IF;
  IF p_amount <= 0 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0007', MESSAGE = 'Le montant du paiement doit être positif.';
  END IF;
  IF ROUND(COALESCE(v_quote.paid_amount, 0) + p_amount, 2) > ROUND(COALESCE(v_quote.amount_ttc, 0), 2) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0005', MESSAGE = 'Le montant dépasse le solde restant du devis.';
  END IF;

  INSERT INTO public.quote_payments (
    devis_id, amount, currency, paid_at, method, reference, note, recorded_by, request_id
  ) VALUES (
    p_quote_id, ROUND(p_amount, 2), COALESCE(v_quote.devise, 'EUR'), p_paid_at,
    p_method, NULLIF(BTRIM(p_reference), ''), NULLIF(BTRIM(p_note), ''), p_recorded_by, p_request_id
  ) RETURNING * INTO v_payment;

  v_paid_amount := ROUND(COALESCE(v_quote.paid_amount, 0) + p_amount, 2);
  v_payment_status := CASE
    WHEN v_paid_amount >= ROUND(COALESCE(v_quote.amount_ttc, 0), 2) THEN 'paid'
    ELSE 'partial'
  END;

  UPDATE public.devis
  SET paid_amount = v_paid_amount,
      payment_status = v_payment_status,
      last_payment_at = p_paid_at,
      devis_status = CASE WHEN v_payment_status = 'paid' THEN 'payé' ELSE devis_status END,
      updated_at = NOW(),
      updated_by = p_recorded_by
  WHERE id = p_quote_id
  RETURNING * INTO v_quote;

  IF v_payment_status = 'paid' THEN
    PERFORM kanban_apply_transition(
      v_quote.qualified_lead_id,
      'acquis',
      '[]'::jsonb,
      p_quote_id,
      'payé',
      p_recorded_by,
      NULL
    );
  END IF;

  INSERT INTO public.interactions (
    qualified_lead_id, commercial_id, devis_id, type, auteur_type, contenu
  ) VALUES (
    v_quote.qualified_lead_id, p_recorded_by, p_quote_id, 'paiement', 'commercial',
    CONCAT(
      'Paiement de ', TO_CHAR(p_amount, 'FM999999999990D00'), ' ', COALESCE(v_quote.devise, 'EUR'),
      CASE WHEN NULLIF(BTRIM(p_reference), '') IS NOT NULL THEN CONCAT(' · Référence ', BTRIM(p_reference)) ELSE '' END
    )
  );

  RETURN jsonb_build_object('paymentId', v_payment.id, 'paidAmount', v_paid_amount, 'paymentStatus', v_payment_status);
END;
$$;

REVOKE ALL ON FUNCTION public.record_quote_payment(UUID, NUMERIC, TIMESTAMPTZ, TEXT, TEXT, TEXT, UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_quote_payment(UUID, NUMERIC, TIMESTAMPTZ, TEXT, TEXT, TEXT, UUID, UUID) TO service_role;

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
ON CONFLICT (id) DO UPDATE SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('quote-template-assets', 'quote-template-assets', false, 5242880,
        ARRAY['image/png', 'image/jpeg'])
ON CONFLICT (id) DO UPDATE SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Images embarquées dans les devis, plafonnées à 2 Mo.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('quote-assets', 'quote-assets', false, 2097152,
        ARRAY['image/png', 'image/jpeg'])
ON CONFLICT (id) DO UPDATE SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Tracés de signature. Bucket dédié plutôt que réutilisation de `quote-assets` :
-- ce sont des pièces probatoires, dont la rétention et la suppression n'obéissent
-- pas aux mêmes règles que les images décoratives d'un devis.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('quote-signature-assets', 'quote-signature-assets', false, 2097152,
        ARRAY['image/png'])
ON CONFLICT (id) DO NOTHING;
