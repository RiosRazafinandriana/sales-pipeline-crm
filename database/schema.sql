-- =============================================================================
-- TABLES
-- =============================================================================

-- identifiant hérité de auth.users (relation 1-1)
-- juste créer une table commercial_accounts avec la même logique (1-1)
-- modifier la fonction de création de nouvels utilisateurs pour gérer les tables multiples par rôle
CREATE TABLE IF NOT EXISTS "client_accounts" (
	"id" UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
	"account_name" TEXT NOT NULL,
	"contact_name" TEXT,
	"contact_email" TEXT UNIQUE,
	"is_active" BOOLEAN DEFAULT true,
	"created_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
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

CREATE TABLE IF NOT EXISTS "raw_leads" (
	"id" UUID DEFAULT gen_random_uuid() PRIMARY KEY,
	"source" TEXT,
	"platform" TEXT,
	"raw_full_name" TEXT,
	"raw_phone" TEXT,
	"raw_email" TEXT,
	"raw_payload" JSONB,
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

-- handle_new_user
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    user_role TEXT;
    meta_json JSONB;
BEGIN
    meta_json := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
    user_role := COALESCE(meta_json->>'role', 'client');

    CASE user_role
        WHEN 'client' THEN
            INSERT INTO public.client_accounts (id, account_name, contact_name, contact_email)
            VALUES (
                NEW.id,
                COALESCE(meta_json->>'account_name', 'Mon Entreprise'),
                COALESCE(meta_json->>'contact_name', ''),
                NEW.email
            );
        WHEN 'commercial' THEN
            NULL; -- En attente v2
        ELSE
            RAISE NOTICE 'Rôle non géré : %', user_role;
    END CASE;

    UPDATE auth.users
    SET raw_app_meta_data = jsonb_set(
        COALESCE(raw_app_meta_data, '{}'::jsonb),
        '{role}',
        to_jsonb(user_role)
    )
    WHERE id = NEW.id;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- POLITIQUES RLS
-- =============================================================================
ALTER TABLE "projects" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Les utilisateurs ne voient que leurs propres projets" 
ON "projects" 
FOR SELECT 
USING (auth.uid() = account_id);