import Link from 'next/link';

export const metadata = { title: 'Uvjeti korištenja — Prijavi me na natječaj' };

export default function TermsPage() {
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
        <h1 className="text-3xl font-extrabold text-gray-900 mb-2">Uvjeti korištenja</h1>
        <p className="text-sm text-gray-400 mb-10">Zadnja izmjena: 19. svibnja 2026.</p>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">1. Prihvaćanje uvjeta</h2>
          <p className="text-gray-600 leading-relaxed">
            Korištenjem usluge &quot;Prijavi me na natječaj&quot; (u daljnjem tekstu: Usluga) prihvaćate ove Uvjete
            korištenja u cijelosti. Ako se ne slažete s bilo kojim dijelom ovih uvjeta, molimo vas da ne koristite
            Uslugu.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">2. Opis usluge</h2>
          <p className="text-gray-600 leading-relaxed">
            Usluga omogućuje korisnicima pripremu i fizičko slanje prijava na natječaje za posao objavljene u
            Narodnim novinama Republike Hrvatske. Korisnik uploadira dokumente, plaća naknadu, a Usluga ispisuje
            i šalje dokumentaciju preporučenom poštom na adresu navedenu u natječaju.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">3. Registracija i korisnički račun</h2>
          <ul className="text-gray-600 space-y-2 list-disc pl-5">
            <li>Za korištenje Usluge morate imati valjanu e-mail adresu i biti punoljetna osoba</li>
            <li>Odgovorni ste za čuvanje lozinke i sigurnost svog korisničkog računa</li>
            <li>Svaki korisnik smije imati samo jedan korisnički račun</li>
            <li>Zabranjeno je koristiti tuđe podatke za registraciju ili predstavljati se kao druga osoba</li>
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">4. Uploadani dokumenti i odgovornost</h2>
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-5 text-yellow-900 text-sm mb-4">
            <strong>Korisnik je isključivo odgovoran za točnost i potpunost dokumenata koje uploadira.</strong>
          </div>
          <ul className="text-gray-600 space-y-2 list-disc pl-5">
            <li>Usluga vrši mehaničko spajanje i ispis dokumenata bez pregleda sadržaja</li>
            <li>Ne jamčimo da će prijava biti uspješna ili da će biti primljena od strane poslodavca</li>
            <li>Dokumenti moraju biti u PDF ili DOCX formatu i ne smiju sadržavati zlonamjerni kod</li>
            <li>Zabranjeno je uploadirati dokumente koji krše autorska prava ili prava trećih osoba</li>
            <li>
              Dokumenti se automatski brišu 30 dana nakon dostave pošiljke — pogledajte{' '}
              <Link href="/privacy" className="text-blue-600 underline">Politiku privatnosti</Link>
            </li>
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">5. Plaćanje i povrat sredstava</h2>
          <ul className="text-gray-600 space-y-2 list-disc pl-5">
            <li>Cijena usluge izračunava se na temelju broja stranica dokumenata i troškova poštarine</li>
            <li>Plaćanje se vrši isključivo putem Stripe platforme kreditnom ili debitnom karticom</li>
            <li>
              <strong>Povrat sredstava nije moguć</strong> nakon što je prijava predana na poštu, budući da su troškovi
              ispisa i poštarine nepovratni
            </li>
            <li>
              U slučaju tehničke greške koja spriječi slanje, kontaktirajte nas na{' '}
              <a href="mailto:support@example.com" className="text-blue-600 underline">support@example.com</a>{' '}
              radi dogovora o povratu ili ponovnom slanju
            </li>
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">6. Rokovi slanja</h2>
          <p className="text-gray-600 leading-relaxed mb-3">
            Nastojimo obraditi i poslati svaku prijavu u roku od <strong>1 radnog dana</strong> od trenutka plaćanja.
            Međutim, ne jamčimo određeni rok dostave jer on ovisi o pošti i drugim vanjskim čimbenicima.
          </p>
          <p className="text-gray-600 leading-relaxed">
            Korisnik je odgovoran za pravovremeno kreiranje prijave s obzirom na rok natječaja. Preporučujemo
            slanje najmanje <strong>3 radna dana</strong> prije isteka roka natječaja.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">7. Ograničenje odgovornosti</h2>
          <p className="text-gray-600 leading-relaxed mb-3">
            Usluga se pruža &quot;kakva jest&quot; (as-is). U najvećoj mjeri dopuštenoj zakonom, isključujemo svaku
            odgovornost za:
          </p>
          <ul className="text-gray-600 space-y-2 list-disc pl-5">
            <li>Gubitak ili kasnjenje pošiljke uzrokovano poštanskim službama</li>
            <li>Odbijanje prijave od strane poslodavca iz bilo kojeg razloga</li>
            <li>Netočne podatke o natječajima preuzete iz Narodnih novina</li>
            <li>Povremenu nedostupnost Usluge zbog održavanja ili tehničkih problema</li>
            <li>Gubitke koji premašuju iznos plaćen za konkretnu transakciju</li>
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">8. Zabranjena uporaba</h2>
          <p className="text-gray-600 leading-relaxed mb-3">Zabranjeno je koristiti Uslugu za:</p>
          <ul className="text-gray-600 space-y-2 list-disc pl-5">
            <li>Slanje lažnih ili obmanjujućih dokumenata</li>
            <li>Automatizirano masovno kreiranje prijava (botovi, skripte)</li>
            <li>Pokušaje neovlaštenog pristupa sustavu ili tuđim podacima</li>
            <li>Bilo kakvu aktivnost koja je protivna važećim zakonima Republike Hrvatske ili EU</li>
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">9. Izmjene uvjeta</h2>
          <p className="text-gray-600 leading-relaxed">
            Zadržavamo pravo izmjene ovih Uvjeta korištenja. O značajnim izmjenama obavijestit ćemo vas
            e-mailom najmanje 14 dana unaprijed. Nastavak korištenja Usluge nakon stupanja izmjena na snagu
            smatra se prihvaćanjem novih uvjeta.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">10. Mjerodavno pravo</h2>
          <p className="text-gray-600 leading-relaxed">
            Ovi Uvjeti korištenja uređeni su pravom Republike Hrvatske. Za sve sporove nadležan je
            stvarno nadležni sud u Republici Hrvatskoj.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-3">11. Kontakt</h2>
          <p className="text-gray-600">
            Za pitanja vezana uz ove Uvjete korištenja kontaktirajte nas na:{' '}
            <a href="mailto:support@example.com" className="text-blue-600 underline">support@example.com</a>
          </p>
        </section>
      </main>

      <footer className="border-t border-gray-100 py-8 px-6 text-center text-sm text-gray-400">
        <p>Nositelj usluge: [naziv pružatelja usluge]</p>
        <p className="mt-1">© 2026 Prijavi me na natječaj · <Link href="/privacy" className="underline">Politika privatnosti</Link></p>
      </footer>
    </div>
  );
}
