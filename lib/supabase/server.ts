import { createServerClient } from '@supabase/ssr';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

// Klijent za Server Components i API Routes (koristi korisnikove kolačiće)
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options as Parameters<typeof cookieStore.set>[2])
            );
          } catch {
            // Server Component — ne može setirati kolačiće, ignoriraj
          }
        },
      },
    }
  );
}

// Singleton service client — ne ovisi o requestu, siguran je za reuse
let _serviceClient: ReturnType<typeof createSupabaseClient> | null = null;

// Service role klijent — zaobilazi RLS (SAMO za server-side logiku!)
export function createServiceClient() {
  if (_serviceClient) return _serviceClient;

  // Koristi Supabase connection pooler URL ako je dostupan (preporučeno za Vercel serverless)
  // Postavi SUPABASE_POOLER_URL na: https://<ref>.supabase.co (isti URL, ali interno koristi PgBouncer)
  const url = process.env.SUPABASE_POOLER_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL!;

  _serviceClient = createSupabaseClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: {
      // Postavlja connection_limit=1 hint za PgBouncer pri direktnim DB pozivima
      headers: { 'x-connection-limit': '1' },
    },
  });

  return _serviceClient;
}
