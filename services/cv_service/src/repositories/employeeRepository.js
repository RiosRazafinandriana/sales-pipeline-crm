import { supabase } from "../config/supabaseClient.js"

export const getComCount = async () => {
    const { data, error, count } = await supabase
        .from('employees')
        .select(`
            id,
            roles!inner (
                role_name
            )`
        , { count: 'exact', head: true })
        .ilike('roles.role_name', '%commercial%')

    if (error) {
        console.error('Erreur lors du comptage :', error)
        throw new Error(error.message) 
    }

    return count 
}