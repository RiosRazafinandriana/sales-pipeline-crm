import { supabase } from "../config/supabaseClient.js"

export const getCaPotentielTotal = async () => {
    const { data, error } = await supabase
        .from('devis_envoyer_cv')
        .select('montant_devis_ht')
    
        if (error) {
            throw new Error(`[Repository Error] Impossible de calculer le CA potentiel : ${error.message}`)
        }

        const totalCaPotentiel = data.reduce((acc, row) => {
            return acc + Number(row.montant_devis_ht || 0)
        }, 0)

        return totalCaPotentiel
}

export const findAllDevis = async () => {
    const { data, error } = await supabase
        .from('devis_envoyer_cv')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) throw new Error(`[Repo] Erreur liste devis : ${error.message}`);
    return data;
};

export const getDevisStatsRaw = async () => {
    const { data, error } = await supabase
        .from('devis_envoyer_cv')
        .select('devis_status, montant_devis_ht');

    if (error) throw new Error(`[Repo] Erreur calcul stats devis : ${error.message}`);
    return data;
};