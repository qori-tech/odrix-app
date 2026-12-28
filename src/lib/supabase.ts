import { createAuthFetch } from './auth-fetch';
import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { parseSupabaseConfig } from './supabase-config';
import { authStorage } from './auth-storage';
import { isImplicitInvitationCallback } from './invitation-callback';

let client: SupabaseClient | undefined;

export function getPublicSupabaseConfig() {
  return parseSupabaseConfig(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}

/** One browser/native client; static rendering never reads browser storage. */
export function getSupabase(): SupabaseClient {
  const server = Platform.OS === 'web' && typeof window === 'undefined';
  if (client && !server) return client;
  // Expo only inlines direct EXPO_PUBLIC_* accesses.
  const config = getPublicSupabaseConfig();
  const instance = createClient(config.url, config.publishableKey, {
    global: { fetch: createAuthFetch(config.url) },
    auth: {
      storage: authStorage,
      persistSession: !server,
      autoRefreshToken: !server,
      detectSessionInUrl: Platform.OS === 'web' && !server,
      flowType: Platform.OS === 'web' && !server && isImplicitInvitationCallback(window.location.href) ? 'implicit' : 'pkce',
    },
  });
  if (!server) client = instance;
  return instance;
}
