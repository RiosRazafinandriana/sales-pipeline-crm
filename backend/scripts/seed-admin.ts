// backend/scripts/seed-admin.ts
// Usage : ADMIN_EMAIL=admin@monetq.com ADMIN_PASSWORD=motdepasse npx ts-node scripts/seed-admin.ts
import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { createClient } from '@supabase/supabase-js';

const BCRYPT_ROUNDS = 10; // aligné sur AuthService

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('ADMIN_EMAIL et ADMIN_PASSWORD sont requis');
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error('SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY manquants');
  }

  const supabase = createClient(supabaseUrl, serviceKey);

  // Anti-doublon
  const { data: existing } = await supabase
    .from('users')
    .select('id')
    .eq('email', email)
    .maybeSingle();
  if (existing) {
    console.log(`⏭️  Un compte existe déjà avec ${email} — rien à faire.`);
    return;
  }

  // Rôle admin (supposé déjà présent en base)
  const { data: role, error: roleErr } = await supabase
    .from('roles')
    .select('id')
    .eq('role_name', 'admin')
    .single();
  if (roleErr || !role) {
    throw new Error(`Rôle 'admin' introuvable : ${roleErr?.message ?? 'aucune ligne'}`);
  }

  const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const { data: user, error: userErr } = await supabase
    .from('users')
    .insert({ email, password_hash, role_id: role.id })
    .select('id, email')
    .single();
  if (userErr || !user) {
    throw new Error(`Insertion admin échouée : ${userErr?.message ?? 'inconnue'}`);
  }

  console.log(`✅ Admin créé : ${user.email} (id ${user.id})`);
}

main().catch((err) => {
  console.error('❌', err instanceof Error ? err.message : err);
  process.exit(1);
});
