-- Index nécessaires à la page « Automatisation » du portail client.
--
-- La vue journée interroge les logs d'UN scénario sur UNE plage horaire :
--   WHERE scenario_id = ? AND timestamp_utc >= ? AND timestamp_utc < ?
--   ORDER BY timestamp_utc
--
-- Les deux index existants sont mono-colonne (`timestamp_utc` seul,
-- `scenario_id` seul). Aucun ne répond à cette requête : Postgres doit soit
-- remonter les deux mois d'historique du scénario pour n'en garder qu'un jour,
-- soit remonter la journée de TOUS les scénarios pour n'en garder qu'un. Il lit
-- donc environ soixante fois ce qu'il rend.
--
-- L'index composite trie par scénario puis par heure : les lignes demandées
-- forment une tranche contiguë, lue directement et déjà ordonnée, ce qui rend
-- le ORDER BY gratuit.
--
-- CONCURRENTLY : la construction ne verrouille pas la table en écriture, le
-- cron de synchronisation Make peut continuer à tourner pendant la migration.
-- Contrepartie : ces ordres ne peuvent PAS être exécutés dans une transaction,
-- ils sont à jouer un par un.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_automation_logs_scenario_timestamp
  ON public.automation_logs (scenario_id, timestamp_utc);

-- Toute résolution d'un scénario passe par son projet (isolation tenant), mais
-- `make_automations.project_id` n'était indexé nulle part.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_make_automations_project
  ON public.make_automations (project_id);

-- À prévoir dans un second temps, hors de cette migration : une fois l'index
-- composite en place, `idx_automation_logs_scenario_id` devient redondant (un
-- composite couvre toute requête portant sur sa première colonne seule). Le
-- supprimer allégerait les écritures, mais c'est une décision d'équipe :
--   DROP INDEX CONCURRENTLY IF EXISTS idx_automation_logs_scenario_id;
