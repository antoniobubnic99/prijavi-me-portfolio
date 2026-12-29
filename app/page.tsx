import { jsonLd as serializeJsonLd } from '@/lib/json-ld';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';

const STEPS = [
  {
    step: '01',
    icon: '🔍',
    title: 'Pronađite natječaj',
    description:
      'Pregledajte sve aktivne natječaje objavljene u Narodnim novinama — na jednom mjestu, uvijek ažurirano.',
  },
  {
    step: '02',
    icon: '📄',
    title: 'Uploadajte dokumente',
    description:
      'Priložite PDF ili Word datoteke — životopis, domovnicu, diplomu i ostale tražene dokumente.',
  },
  {
    step: '03',
    icon: '💳',
    title: 'Platite online',
    description:
      'Sigurno plaćanje karticom putem Stripe-a. Cijena ovisi o broju stranica dokumenata.',
  },
  {
    step: '04',
    icon: '📮',
    title: 'Mi šaljemo poštom',
    description:
      'Ispisujemo i šaljemo vašu prijavu preporučenom poštom na adresu institucije. Dobivate e-mail s potvrdom.',
  },
];

const TRUST = [
  {
    icon: '🔒',
    title: 'Enkriptirana pohrana',
    desc: 'Svi dokumenti pohranjuju se u privatnim bucketima bez javnog pristupa. Nitko osim vas (i naše usluge za ispis) ne vidi vaše dokumente.',
  },
  {
    icon: '🗑️',
    title: 'Automatsko brisanje',
    desc: 'Vaši dokumenti se automatski trajno brišu 30 dana nakon što vaša prijava bude uručena primatelju.',
  },
  {
    icon: '🇪🇺',
    title: 'GDPR usklađenost',
    desc: 'Prikupljamo samo ono što je nužno za slanje prijave. Imate pravo na pristup, ispravak i brisanje svih podataka u svakom trenutku.',
  },
  {
    icon: '📋',
    title: 'Preporučena pošiljka',
    desc: 'Svaka prijava šalje se kao preporučena poštanska pošiljka s brojem praćenja koji pratite u svom profilu.',
  },
];

const FAQ = [
  {
    q: 'Koje natječaje možete slati?',
    a: 'Isključivo natječaje za posao koji zahtijevaju fizičku poštansku prijavu — tipično natječaji javnih institucija, škola, bolnica i državnih tijela objavljeni u Narodnim novinama RH.',
  },
  {
    q: 'Koliko košta usluga?',
    a: 'Cijena se izračunava automatski: fiksni trošak poštarine (3,50 €) + omotnica i rukovanje (2,15 €) + 0,07 € po stranici dokumenata. Za prosječnu prijavu od 15 stranica ukupno iznosi oko 6,70 €.',
  },
  {
    q: 'Kada će moja prijava biti poslana?',
    a: 'Nastojimo obraditi i predati svaku prijavu na poštu unutar 1 radnog dana od plaćanja. Dobit ćete e-mail s potvrdom čim pošiljka bude predana.',
  },
  {
    q: 'Što se dogodi s mojim dokumentima?',
    a: 'Dokumenti se pohranaju u enkriptiranom privatnom skladištu isključivo za potrebe ispisa. Automatski se trajno brišu 30 dana nakon dostave. Nikad ih ne dijelimo s trećim stranama osim PrintNode servisa koji vrši fizički ispis.',
  },
  {
    q: 'Što ako uploadam krivi dokument?',
    a: 'Prijavu možete otkazati sve dok nije plaćena. Nakon plaćanja dokumenti odlaze na ispis unutar 1 radnog dana — kontaktirajte nas odmah na support@example.com i pokušat ćemo zaustaviti slanje.',
  },
  {
    q: 'Kako se prijaviti na natječaj u Narodnim novinama?',
    a: 'Natječaj iz Narodnih novina obično zahtijeva da tiskanu prijavu s dokumentacijom pošaljete preporučenom poštom na adresu institucije. Kod nas pronađete natječaj, uploadate dokumente, a mi ih ispisujemo i šaljemo poštom umjesto vas — bez odlaska na poštu.',
  },
  {
    q: 'Koja dokumentacija treba za javni natječaj za posao?',
    a: 'Najčešće se traži zamolba, životopis, dokaz o stručnoj spremi (diploma), domovnica ili osobna te uvjerenje o nekažnjavanju. Točan popis naveden je u samom natječaju — vi priložite tražene PDF ili Word datoteke, a mi ih uredno ispisujemo i šaljemo.',
  },
  {
    q: 'Šalje li se prijava na natječaj stvarno fizičkom poštom?',
    a: 'Da. Svaku prijavu šaljemo kao preporučenu poštansku pošiljku s brojem za praćenje na adresu institucije navedenu u natječaju, jer javne ustanove u pravilu ne priznaju prijavu e-mailom.',
  },
];

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map((item) => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: { '@type': 'Answer', text: item.a },
  })),
};

export default async function HomePage() {
  const supabase = await createClient();
  let user = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch (e) {
    console.error('[HomePage] auth.getUser failed:', e);
  }

  const ime = user?.user_metadata?.ime || '';
  const prezime = user?.user_metadata?.prezime || '';
  const displayName = (ime && prezime)
    ? `${ime} ${prezime}`
    : (user?.user_metadata?.full_name || user?.email?.split('@')[0] || null);

  return (
    <div className="min-h-screen bg-white font-sans">

      {/* ── Header ─────────────────────────────────────────── */}
      <header className="bg-white/80 backdrop-blur border-b border-gray-100 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="text-xl font-extrabold tracking-tight text-blue-600">
            Prijavi me na natječaj
          </Link>
          <nav className="flex items-center gap-3">
            <Link href="/contests" className="text-sm text-gray-600 hover:text-gray-900 font-medium px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors">
              Natječaji
            </Link>
            {user ? (
              <Link href="/applications" className="text-sm font-semibold text-gray-800 bg-blue-50 px-4 py-2 rounded-lg hover:bg-blue-100 transition-colors">
                {displayName}
              </Link>
            ) : (
              <>
                <Link href="/login" className="text-sm font-medium text-gray-600 hover:text-gray-900 px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors">
                  Prijavi se
                </Link>
                <Link href="/register" className="text-sm font-semibold bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors">
                  Registriraj se
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* ── Hero ───────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 text-white py-24 sm:py-32 px-6">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-blue-500/30 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-72 h-72 bg-indigo-500/30 rounded-full blur-3xl pointer-events-none" />
        <div className="relative max-w-3xl mx-auto text-center space-y-6">
          <span className="inline-block bg-white/15 text-white text-xs font-bold px-4 py-1.5 rounded-full uppercase tracking-widest">
            Za natječaje koji zahtijevaju fizičku poštansku prijavu
          </span>
          <h1 className="text-4xl sm:text-6xl font-extrabold leading-tight tracking-tight">
            Natječaji iz Narodnih novina —<br />
            <span className="text-blue-200">mi šaljemo, vi se ne morate micati</span>
          </h1>
          <p className="text-lg sm:text-xl text-blue-100 max-w-2xl mx-auto leading-relaxed">
            Uploadajte dokumente, mi ih ispisujemo i šaljemo preporučenom poštom na
            adresu institucije. Bez odlaska na poštu, bez printanja, bez gužve.
          </p>
          <div className="flex flex-wrap gap-4 justify-center pt-2">
            <Link href="/contests" className="bg-white text-blue-700 font-bold px-8 py-4 rounded-xl text-lg hover:bg-blue-50 transition-colors shadow-xl">
              Pregledaj natječaje →
            </Link>
            {!user && (
              <Link href="/register" className="bg-white/10 border border-white/30 text-white font-semibold px-8 py-4 rounded-xl text-lg hover:bg-white/20 transition-colors">
                Registriraj se besplatno
              </Link>
            )}
          </div>
          <p className="text-blue-200 text-sm">
            Svi natječaji automatski preuzeti iz Narodnih novina RH · Ažurirano svakodnevno
          </p>
        </div>
      </section>

      {/* ── Stats ───────────────────────────────────────────── */}
      <section className="bg-gray-50 border-b border-gray-100">
        <div className="max-w-4xl mx-auto px-6 py-10 grid grid-cols-2 sm:grid-cols-4 gap-6 text-center">
          {[
            { value: '1 radni dan', label: 'Rok obrade prijave' },
            { value: 'Preporučeno', label: 'Pošiljka s praćenjem' },
            { value: '30 dana', label: 'Pa brišemo vaše podatke' },
            { value: 'GDPR', label: 'Usklađena obrada podataka' },
          ].map(s => (
            <div key={s.label}>
              <p className="text-2xl font-extrabold text-blue-600">{s.value}</p>
              <p className="text-xs text-gray-500 mt-1 leading-tight">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Kako funkcionira ────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900">Kako funkcionira?</h2>
          <p className="text-gray-500 mt-3 text-lg">Četiri koraka do vaše prijave</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {STEPS.map((f) => (
            <div key={f.step} className="relative bg-white border border-gray-100 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow">
              <span className="absolute top-4 right-4 text-xs font-bold text-gray-200">{f.step}</span>
              <div className="text-3xl mb-3">{f.icon}</div>
              <h3 className="text-base font-bold text-gray-900 mb-2">{f.title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{f.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Trust / Sigurnost ───────────────────────────────── */}
      <section className="bg-slate-50 border-y border-gray-100 py-20 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-extrabold text-gray-900">Zašto nam možete povjeriti dokumente?</h2>
            <p className="text-gray-500 mt-3 max-w-xl mx-auto">
              Razumijemo da uploadate životopis, domovnicu i diplome. Evo kako ih štitimo.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {TRUST.map(t => (
              <div key={t.title} className="bg-white rounded-2xl p-6 border border-gray-100 flex gap-4">
                <span className="text-2xl shrink-0">{t.icon}</span>
                <div>
                  <h3 className="font-bold text-gray-900 mb-1">{t.title}</h3>
                  <p className="text-sm text-gray-500 leading-relaxed">{t.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Za koga je ovo ──────────────────────────────────── */}
      <section className="max-w-4xl mx-auto px-6 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-extrabold text-gray-900">Za koga je ova usluga?</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {[
            {
              icon: '👩‍🏫',
              title: 'Prosvjetni radnici',
              desc: 'Natječaji za učitelje, nastavnike i stručne suradnike u školama redovito zahtijevaju fizičku prijavu s ovjerenim dokumentima.',
            },
            {
              icon: '👨‍⚕️',
              title: 'Zdravstveni djelatnici',
              desc: 'Bolnice i domovi zdravlja česti su poslodavci koji inzistiraju na papirnatoj prijavi prema Zakonu o zdravstvenoj zaštiti.',
            },
            {
              icon: '🏛️',
              title: 'Tražitelji posla u javnoj upravi',
              desc: 'JLS, državna tijela i javne ustanove gotovo uvijek zahtijevaju preporučenu poštansku pošiljku s kompletnom dokumentacijom.',
            },
          ].map(c => (
            <div key={c.title} className="text-center p-6 rounded-2xl bg-white border border-gray-100 shadow-sm">
              <div className="text-4xl mb-3">{c.icon}</div>
              <h3 className="font-bold text-gray-900 mb-2">{c.title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{c.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────── */}
      <section className="bg-gray-50 border-y border-gray-100 py-20 px-6">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqSchema) }}
        />
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-extrabold text-gray-900">Često postavljana pitanja</h2>
          </div>
          <div className="space-y-4">
            {FAQ.map((item) => (
              <details key={item.q} className="group bg-white border border-gray-200 rounded-xl overflow-hidden">
                <summary className="flex items-center justify-between px-6 py-4 cursor-pointer font-semibold text-gray-900 hover:bg-gray-50 list-none">
                  {item.q}
                  <span className="ml-4 shrink-0 text-gray-400 group-open:rotate-180 transition-transform">▾</span>
                </summary>
                <div className="px-6 pb-4 text-sm text-gray-600 leading-relaxed border-t border-gray-100 pt-3">
                  {item.a}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── B2B ──────────────────────────────────────────────── */}
      <section className="max-w-4xl mx-auto px-6 py-20">
        <div className="bg-violet-50 border border-violet-100 rounded-3xl p-10 flex flex-col sm:flex-row items-center gap-8">
          <div className="text-5xl shrink-0">🏢</div>
          <div className="flex-1 text-center sm:text-left">
            <h2 className="text-2xl font-extrabold text-violet-900 mb-2">
              Radite kao HR agencija ili posrednik?
            </h2>
            <p className="text-violet-700 leading-relaxed mb-5">
              Prijavite klijente na natječaje brže i jednostavnije — centralizirano upravljanje,
              sva dokumentacija na jednom mjestu, plaćanje po organizaciji.
            </p>
            <Link
              href="/b2b"
              className="inline-block bg-violet-600 text-white font-bold px-7 py-3 rounded-xl hover:bg-violet-700 transition-colors"
            >
              Javite se za B2B pristup →
            </Link>
          </div>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────────── */}
      <section className="bg-gradient-to-r from-blue-600 to-indigo-700 mx-4 sm:mx-6 my-16 rounded-3xl overflow-hidden">
        <div className="max-w-3xl mx-auto px-8 py-16 text-center text-white">
          <h2 className="text-3xl font-extrabold mb-4">Spremni za prvu prijavu?</h2>
          <p className="text-blue-100 mb-8 text-lg">
            Pregledajte trenutno aktivne natječaje iz Narodnih novina i pokrenite prijavu u par minuta.
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Link href="/contests" className="bg-white text-blue-700 font-bold px-10 py-4 rounded-xl text-lg hover:bg-blue-50 transition-colors shadow-lg">
              Pregledaj natječaje
            </Link>
            {!user && (
              <Link href="/register" className="border-2 border-white/50 text-white font-semibold px-8 py-4 rounded-xl text-lg hover:bg-white/10 transition-colors">
                Registriraj se besplatno
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────── */}
      <footer className="border-t border-gray-100 py-10 px-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <p className="font-extrabold text-blue-600 text-lg">Prijavi me na natječaj</p>
              <p className="text-sm text-gray-400 mt-0.5">
                Usluga za fizičko slanje prijava na natječaje iz Narodnih novina RH
              </p>
            </div>
            <div className="flex flex-wrap gap-4 text-sm text-gray-400 justify-center">
              <Link href="/contests" className="hover:text-gray-600">Natječaji</Link>
              <Link href="/privacy" className="hover:text-gray-600 underline">Politika privatnosti</Link>
              <Link href="/terms" className="hover:text-gray-600 underline">Uvjeti korištenja</Link>
              <a href="mailto:support@example.com" className="hover:text-gray-600">support@example.com</a>
            </div>
          </div>
          <p className="text-center text-xs text-gray-300 mt-8">
            Nositelj usluge: [naziv pružatelja usluge] · © 2026 Prijavi me na natječaj
          </p>
        </div>
      </footer>

    </div>
  );
}
