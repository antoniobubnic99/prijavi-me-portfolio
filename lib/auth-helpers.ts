import { createClient } from './supabase/server';
import { NextResponse } from 'next/server';
import type { User } from '@supabase/supabase-js';

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type AuthOk = { ok: true; user: User; supabase: Supabase };
type AuthFail = { ok: false; response: NextResponse };
export type AuthResult = AuthOk | AuthFail;

export async function requireUser(): Promise<AuthResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, response: NextResponse.json({ error: 'Neautentificiran' }, { status: 401 }) };
  }
  // Provjeri je li korisnik soft-deleted u users tablici
  const { data: profile } = await supabase
    .from('users')
    .select('deleted_at')
    .eq('id', user.id)
    .single();
  if (profile?.deleted_at) {
    return { ok: false, response: NextResponse.json({ error: 'Korisnicki racun je obrisan' }, { status: 401 }) };
  }
  return { ok: true, user, supabase };
}

export async function requireAdmin(): Promise<AuthResult> {
  const auth = await requireUser();
  if (!auth.ok) return auth;
  const { data: profile } = await auth.supabase
    .from('users').select('is_admin').eq('id', auth.user.id).single();
  if (!profile?.is_admin) {
    return { ok: false, response: NextResponse.json({ error: 'Zabranjen pristup' }, { status: 403 }) };
  }
  return auth;
}
