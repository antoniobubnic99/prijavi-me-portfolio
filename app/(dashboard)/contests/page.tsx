import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import ContestsClient from '@/components/ContestsClient';

export const metadata: Metadata = {
  title: 'Natječaji za posao — Hrvatska 2026',
  description: 'Pretraži tisuće aktualnih natječaja iz Narodnih novina i HZZ-a. Uploadajte dokumente — mi šaljemo prijavu preporučenom poštom.',
  keywords: ['natječaji za posao Hrvatska 2026', 'natječaj učitelj nastavnik 2026', 'natječaj bolnica posao', 'prijava na natječaj Narodne novine', 'HZZ natječaji'],
  openGraph: {
    title: 'Natječaji za posao — Hrvatska 2026',
    description: 'Pretraži tisuće aktualnih natječaja iz Narodnih novina i HZZ-a. Pošaljemo prijavu poštom.',
  },
};

export default async function ContestsPage() {
  const supabase = await createClient();

  let user = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch (e) {
    console.error('[ContestsPage] auth.getUser failed:', e);
  }

  const { data: contests } = await supabase
    .from('contests')
    .select('*')
    .eq('aktivan', true)
    .order('created_at', { ascending: false });

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <ContestsClient contests={contests ?? []} isLoggedIn={!!user} />
    </div>
  );
}
