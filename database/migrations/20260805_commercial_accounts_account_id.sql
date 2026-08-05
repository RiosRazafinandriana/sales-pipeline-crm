-- Rattachement d'un compte commercial à son client propriétaire.
--
-- Jusqu'ici, un commercial n'était relié à un client que par ricochet, via
-- commercial_projects -> projects.account_id. Un commercial affecté à zéro
-- projet n'appartenait donc à personne : impossible de le lister, de le
-- modifier ou de le supprimer depuis le portail client. Cette colonne rend le
-- rattachement direct et fait de l'isolation multi-tenant un simple
-- WHERE account_id = <client connecté>.
--
-- Colonne NULLABLE volontairement, pour trois raisons :
--   1. la route admin POST /api/auth/register/commercial ne fournit pas de
--      propriétaire, un NOT NULL la casserait ;
--   2. les commerciaux existants sans projet ne sont rattachables à aucun
--      compte de façon fiable, un NOT NULL bloquerait la migration ;
--   3. une ligne à NULL est invisible de tous les tenants puisque toute
--      lecture filtre sur account_id : le défaut est fermé, pas ouvert.

ALTER TABLE public.commercial_accounts
    ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES public.client_accounts (id) ON DELETE CASCADE;

-- Reprise des données existantes : on ne rattache que les cas non ambigus,
-- c'est-à-dire les commerciaux dont tous les projets appartiennent à un seul
-- et même compte client.
UPDATE public.commercial_accounts ca
   SET account_id = origine.account_id
  FROM (
        SELECT cp.commercial_id,
               MIN(p.account_id::text)::uuid AS account_id,
               COUNT(DISTINCT p.account_id)  AS comptes_distincts
          FROM public.commercial_projects cp
          JOIN public.projects p ON p.id = cp.project_id
         GROUP BY cp.commercial_id
       ) AS origine
 WHERE ca.id = origine.commercial_id
   AND ca.account_id IS NULL
   AND origine.comptes_distincts = 1;

-- Diagnostic à exécuter après la reprise. Les lignes remontées sont à traiter
-- à la main : commerciaux sans projet, ou affectés à des projets de plusieurs
-- comptes clients (situation qui ne devrait pas exister). Tant qu'ils restent
-- à NULL, ils sont ingérables depuis n'importe quel portail client.
--   SELECT id, first_name, last_name
--     FROM public.commercial_accounts
--    WHERE account_id IS NULL;

-- Audit de cohérence des deux drapeaux d'activation. users.is_active fait
-- autorité pour l'authentification, commercial_accounts.is_active alimente les
-- KPI. Les lignes remontées ont divergé et sont à réaligner à la main.
--   SELECT ca.id, u.is_active AS auth, ca.is_active AS profil
--     FROM public.commercial_accounts ca
--     JOIN public.users u ON u.id = ca.id
--    WHERE COALESCE(u.is_active, TRUE) IS DISTINCT FROM COALESCE(ca.is_active, TRUE);

-- Toute lecture du portail client filtre sur account_id et trie les actifs
-- avant les inactifs.
CREATE INDEX IF NOT EXISTS idx_commercial_accounts_account
    ON public.commercial_accounts (account_id, is_active);
