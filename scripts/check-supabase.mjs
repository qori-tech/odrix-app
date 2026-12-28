import { existsSync } from 'node:fs';
import { parseSupabaseConfig } from '../src/lib/supabase-config.ts';
import { checkSupabaseConnection } from '../src/lib/supabase-health.ts';

// Existing process variables win; local overrides the shared .env file.
for (const file of ['.env.local', '.env']) if (existsSync(file)) process.loadEnvFile(file);

try {
  const config = parseSupabaseConfig(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const checks = await checkSupabaseConnection(config);
  for (const check of checks) console.log(`${check.ok ? 'OK' : 'ERROR'} · ${check.service} · ${check.detail}`);
  if (checks.some(check => !check.ok)) { process.exitCode = 1; }
  else {
  console.log('Conexión verificada. No se han creado tablas ni modificado registros.');
  }
} catch (error) {
  console.error(error instanceof Error && error.message ? error.message : 'No se pudo verificar Supabase.');
  process.exitCode = 1;
}
