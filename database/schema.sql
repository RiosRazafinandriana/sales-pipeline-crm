-- =============================================================================
-- TABLES
-- =============================================================================

-- identifiant hérité de auth.users (relation 1-1)
-- juste créer une table commercial_accounts avec la même logique (1-1)
-- modifier la fonction de création de nouvels utilisateurs pour gérer les tables multiples par rôle
CREATE TABLE IF NOT EXISTS "client_accounts" (
	"id" UUID REFERENCES "users" ("id") ON DELETE CASCADE PRIMARY KEY,
	"account_name" TEXT NOT NULL,
	"contact_name" TEXT,
	"contact_email" TEXT UNIQUE,
	"is_active" BOOLEAN DEFAULT true,
	"created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "users" (
	"id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
	"email" TEXT NOT NULL UNIQUE,
	"password_hash" TEXT NOT NULL,          
	"role_id" INTEGER NOT NULL REFERENCES "roles"("id"),  
	"is_active" BOOLEAN DEFAULT true,       
	"hashed_refresh_token" TEXT;
	"created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "roles" (
	"id" SERIAL PRIMARY KEY,
	"role_name" TEXT NOT NULL UNIQUE
);

-- rls activé, politique : les utilisateurs n'ont accès qu'à leurs propres projets
CREATE TABLE IF NOT EXISTS "projects" (
	"id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
	"account_id" UUID NOT NULL REFERENCES "client_accounts"("id") ON DELETE CASCADE,
	"project_name" TEXT NOT NULL,
	"project_slug" TEXT NOT NULL UNIQUE,
	"status" TEXT DEFAULT 'active',
	"custom_fields" JSONB,
	"created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- automatisation injecte le project_id car un automatisation par projet
CREATE TABLE IF NOT EXISTS "qualified_leads" (
	"id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
	"raw_lead_id" UUID NOT NULL UNIQUE REFERENCES "raw_leads"("id") ON DELETE CASCADE,
	"project_id" UUID NOT NULL REFERENCES "projects"("id") ON DELETE CASCADE,
	"source" TEXT,
	"full_name" TEXT,
	"phone" TEXT,
	"email" TEXT,
	"qualification_lead" TEXT,
	"scoring" INTEGER,
	"is_email_bienvenue_sent" BOOLEAN DEFAULT false,
	"custom_fields_value" JSONB,
	"created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "devis" (
	"id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
	"qualified_lead_id" UUID NOT NULL UNIQUE REFERENCES "qualified_leads"("id") ON DELETE CASCADE,
	"devis_number" TEXT UNIQUE,
	"amount_ttc" NUMERIC,
	"amount_ht" NUMERIC,
	"devise" TEXT DEFAULT 'EUR',
	"devis_status" TEXT DEFAULT 'a_envoyer',
	"sent_at" TIMESTAMPTZ,
	"signed_at" TIMESTAMPTZ,
	"stripe_payment_link" TEXT,
	"pdf_url" TEXT,
	"created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "relances" (
    "id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    "devis_id" UUID NOT NULL REFERENCES "devis"("id") ON DELETE CASCADE,
    "type_relance" TEXT, -- default = J+1, values: J+1, J+3, J+7
	"statut_relance" TEXT, -- default 'à valider', values: à valider, validé
    "date_envoi" TIMESTAMP WITH TIME ZONE, -- existe quand statut passe à 'validé'
	"created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- TODO:
-- implémenter la logique de supression en cascade entre les tables/relations
-- ajouter des index

-- v3 : newsletters

-- =============================================================================
-- FONCTIONS
-- =============================================================================



-- =============================================================================
-- POLITIQUES RLS
-- =============================================================================
