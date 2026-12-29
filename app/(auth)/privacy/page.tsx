import Link from 'next/link';

export const metadata = { title: 'Politika privatnosti — Prijavi me na natječaj' };

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white">
      <header className="bg-white/80 backdrop-blur border-b border-gray-100 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="text-xl font-extrabold tracking-tight text-blue-600">
            Prijavi me na natječaj
          </Link>
          <Link href="/" className="text-sm text-gray-500 hover:text-gray-800">← Natrag</Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-16 prose prose-gray">
        <h1 className="text-3xl font-extrabold text-gray-900 mb-2">Politika privatnosti</h1>
        <p className="text-sm text-gray-400 mb-10">Zadnja izmjena: 19. svibnja 2026.</p>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">1. Tko smo</h2>
          <p className="text-gray-600 leading-relaxed">
            &quot;Prijavi me na natječaj&quot; (u daljnjem tekstu: Usluga) je web-aplikacija koja korisnicima
            omogućuje pripremu i fizičko slanje prijava na natječaje za posao objavljene u Narodnim novinama
            Republike Hrvatske. Uslugu pruža [naziv i adresa pružatelja usluge] (kontakt podaci na dnu ove stranice).
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">2. Koje osobne podatke prikupljamo</h2>
          <ul className="text-gray-600 space-y-2 list-disc pl-5">
            <li><strong>Podaci za račun:</strong> ime, prezime, e-mail adresa</li>
            <li><strong>Podaci za slanje:</strong> adresa pošiljatelja, OIB</li>
            <li><strong>Dokumenti:</strong> PDF i Word datoteke koje sami uploadate (životopis, domovnica, diploma i dr.)</li>
            <li><strong>Podaci o plaćanju:</strong> Stripe session ID i payment intent ID (broj kartice nikada ne vidimo niti pohranjujemo)</li>
            <li><strong>Tehnički podaci:</strong> IP adresa pri određenim akcijama (audit log), datum i vrijeme radnji</li>
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">3. Zašto prikupljamo podatke</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-gray-600 border-collapse">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 pr-4 font-semibold">Svrha</th>
                  <th className="text-left py-2 font-semibold">Pravna osnova</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['Priprema i slanje prijave poštom', 'Izvršenje ugovora (čl. 6 st. 1 (b) GDPR)'],
                  ['Obrada plaćanja putem Stripe-a', 'Izvršenje ugovora'],
                  ['Slanje potvrde i obavijesti e-mailom', 'Izvršenje ugovora'],
                  ['GDPR evidencija i audit log', 'Pravna obveza (čl. 6 st. 1 (c) GDPR)'],
                  ['Poboljšanje usluge', 'Legitimni interes (čl. 6 st. 1 (f) GDPR)'],
                ].map(([svrha, osnova], i) => (
                  <tr key={i} className="border-b border-gray-100">
                    <td className="py-2 pr-4">{svrha}</td>
                    <td className="py-2 text-gray-500">{osnova}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">4. Čuvanje i brisanje podataka</h2>
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-5 text-blue-900 text-sm mb-4">
            <strong>Vaši dokumenti automatski se brišu 30 dana nakon što vaša prijava bude uručena primatelju.</strong>
          </div>
          <ul className="text-gray-600 space-y-2 list-disc pl-5">
            <li>Uploadani dokumenti (PDF, DOCX) brišu se iz pohrane 30 dana od dostave</li>
            <li>Generirani finalni PDF briše se zajedno s dokumentima</li>
            <li>Minimalni zapis o prijavi (bez dokumenata) može ostati u svrhu računovodstvene evidencije</li>
            <li>Možete zatražiti brisanje svih podataka kontaktiranjem na adresu navedenu ispod</li>
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">5. Dijeljenje podataka s trećim stranama</h2>
          <ul className="text-gray-600 space-y-2 list-disc pl-5">
            <li><strong>Stripe Inc.</strong> — obrada platnih transakcija (SAD; standardne ugovorne klauzule EU)</li>
            <li><strong>Supabase Inc.</strong> — pohrana podataka i dokumenata (EU region)</li>
            <li><strong>PrintNode Ltd.</strong> — slanje PDF dokumenata na fizički ispis</li>
            <li><strong>Resend Inc.</strong> — slanje transakcijskih e-mailova</li>
            <li><strong>Vercel Inc.</strong> — hosting aplikacije</li>
            <li><strong>PostHog Inc.</strong> — statistika posjeta i korištenja (podaci u EU, Frankfurt; bez kolačića)</li>
          </ul>
          <p className="text-gray-600 mt-3 text-sm">
            Vaše podatke ne prodajemo, ne iznajmljujemo niti dijelimo s trećim stranama za marketinške svrhe.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">6. Vaša prava</h2>
          <p className="text-gray-600 mb-3">Sukladno GDPR-u, imate pravo na:</p>
          <ul className="text-gray-600 space-y-1 list-disc pl-5">
            <li>Pristup vašim osobnim podacima</li>
            <li>Ispravak netočnih podataka</li>
            <li>Brisanje podataka (&quot;pravo na zaborav&quot;)</li>
            <li>Prenosivost podataka</li>
            <li>Prigovor na obradu</li>
            <li>Podnošenje pritužbe AZOP-u (Agencija za zaštitu osobnih podataka, <a href="https://azop.hr" className="text-blue-600 underline">azop.hr</a>)</li>
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">7. Kolačići</h2>
          <p className="text-gray-600">
            Koristimo isključivo tehničke kolačiće neophodne za funkcioniranje prijave (autentikacijski token).
            Ne koristimo kolačiće za praćenje niti marketinške svrhe. Statistiku posjeta vodimo putem PostHoga bez kolačića i bez pohrane na vašem uređaju (posjećene stranice, vrsta uređaja, približna lokacija iz IP adrese).
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">8. Kontakt</h2>
          <p className="text-gray-600">
            Za sva pitanja vezana uz obradu osobnih podataka kontaktirajte nas na:{' '}
            <a href="mailto:support@example.com" className="text-blue-600 underline">support@example.com</a>
          </p>
        </section>
      </main>

      <footer className="border-t border-gray-100 py-8 px-6 text-center text-sm text-gray-400">
        <p>Nositelj usluge: [naziv pružatelja usluge]</p>
        <p className="mt-1">© 2026 Prijavi me na natječaj · <Link href="/terms" className="underline">Uvjeti korištenja</Link></p>
      </footer>
    </div>
  );
}
