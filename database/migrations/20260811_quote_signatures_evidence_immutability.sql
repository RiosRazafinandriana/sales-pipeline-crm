-- Immuabilité des colonnes probatoires de `quote_signatures`.
--
-- Le journal d'audit est déjà append-only depuis
-- 20260805_quote_signature_evidence.sql, mais les empreintes et les chemins des
-- trois documents de la chaîne probatoire restaient de simples colonnes
-- modifiables. Le backend se connecte avec la clé service_role, qui contourne
-- la RLS : rien en base n'empêchait de réécrire une empreinte après coup, ni de
-- repointer un chemin vers un autre fichier. L'un comme l'autre suffisait à
-- faire passer un document substitué pour l'original, sans casser la chaîne
-- d'audit puisque celle-ci ne porte que sur les événements.
--
-- Règle retenue : écriture unique, colonne par colonne. Une colonne encore NULL
-- peut être renseignée ; une colonne déjà renseignée ne peut plus jamais
-- changer. Réécrire la même valeur reste permis, pour qu'un rejeu ne casse pas.
--
-- Pourquoi pas « figer dès que status = 'signed' » : le scellement se fait en
-- deux temps. `confirm()` passe le statut à 'signed' et écrit l'empreinte source
-- dans le même UPDATE, puis `seal()` écrit les colonnes signed_* et evidence_*
-- dans un second UPDATE, alors que le statut vaut déjà 'signed'. Une règle
-- indexée sur le statut bloquerait ce second UPDATE et aucune signature
-- n'aboutirait plus. L'écriture unique ferme exactement la même porte, sans
-- dépendre de l'ordre des écritures.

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

DROP TRIGGER IF EXISTS quote_signatures_evidence_no_rewrite ON public.quote_signatures;
CREATE TRIGGER quote_signatures_evidence_no_rewrite
BEFORE UPDATE ON public.quote_signatures
FOR EACH ROW EXECUTE FUNCTION public.quote_signatures_freeze_evidence();
