-- Migration 011: Populate new contest fields + insert Sisak contest
-- Run this in Supabase SQL Editor after applying migration 010

-- ─── INSERT Grad Sisak (new contest) ────────────────────────────────────────
INSERT INTO contests (
  naslov, institucija, odjel, adresa_primatelja, rok_prijave,
  izvor_link, nn_broj, radno_mjesto, tekst_natjecaja, napomena_kuverte,
  aktivan, created_at, updated_at
) VALUES (
  'Javni natječaj za prijam u službu',
  'Grad Sisak',
  'Upravni odjel za društvene djelatnosti i opće poslove',
  'Rimska 26, 44000 Sisak',
  '2026-05-30',
  'https://narodne-novine.nn.hr/clanci/oglasi/o8415543.html',
  'NN 50/2026',
  'viši stručni suradnik za opće poslove',
  $text$Grad Sisak, Upravni odjel za društvene djelatnosti i opće poslove, raspisuje javni natječaj za prijam u službu na radno mjesto VIŠI STRUČNI SURADNIK ZA OPĆE POSLOVE — 1 izvršitelj/ica, na neodređeno puno radno vrijeme, uz obvezni probni rad od 3 mjeseca.

UVJETI:
– sveučilišni diplomski studij ili sveučilišni integrirani prijediplomski i diplomski studij ili stručni diplomski studij društvene struke
– najmanje jedna godina radnog iskustva na odgovarajućim poslovima
– položen državni ispit II. razine
– poznavanje rada na računalu
– znanje engleskog ili njemačkog jezika

Natjecati se mogu i kandidati koji su prema prijašnjim propisima stekli visoku stručnu spremu tražene struke.

Natjecati se mogu i kandidati koji nemaju položen državni ispit, uz obvezu da ga polože najkasnije u roku od godine dana od dana početka rada u službi utvrđenog rješenjem o rasporedu na radno mjesto.

POPIS DOKUMENATA:
Uz prijavu na natječaj kandidati su dužni priložiti:
– životopis,
– dokaz o hrvatskom državljanstvu (preslik osobne iskaznice, putovnice ili domovnice),
– dokaz o stručnoj spremi (preslik diplome),
– preslik uvjerenja o položenom državnom ispitu (ako kandidat ima položen državni ispit ili svjedodžbu o položenom ispitu),
– dokaz o znanju engleskog ili njemačkog jezika,
– dokaz o ukupnom radnom iskustvu i radnom iskustvu na odgovarajućim poslovima u trajanju od najmanje jedne godine (elektronički zapis HZMO-a, preslik ugovora o radu ili rješenja o rasporedu ili potvrdu poslodavca),
– vlastoručno potpisana prijava s podacima podnositelja (ime i prezime, adresa prebivališta, broj telefona, adresa e-pošte, naziv radnog mjesta).

Prijave s prilozima dostavljaju se na adresu: Grad Sisak, Rimska 26, 44000 Sisak ili osobno u pisarnicu Grada Siska, u roku od 8 dana od dana objave natječaja u Narodnim novinama, s obveznom naznakom: »Prijava na javni natječaj za prijam u službu viši stručni suradnik za opće poslove – ne otvarati«.$text$,
  'Prijava na javni natječaj za prijam u službu viši stručni suradnik za opće poslove – ne otvarati',
  true,
  now(),
  now()
)
ON CONFLICT (izvor_link) DO UPDATE SET
  odjel             = EXCLUDED.odjel,
  radno_mjesto      = EXCLUDED.radno_mjesto,
  tekst_natjecaja   = EXCLUDED.tekst_natjecaja,
  napomena_kuverte  = EXCLUDED.napomena_kuverte,
  updated_at        = now();

-- ─── UPDATE existing contests ────────────────────────────────────────────────

UPDATE contests SET
  radno_mjesto     = 'Učitelj/ica razredne nastave',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$Osnovna škola Milna, Milna, raspisuje natječaj za radno mjesto učitelja/ice razredne nastave — 1 izvršitelj/ica, na određeno puno radno vrijeme.

Uvjeti: Prema Zakonu o odgoju i obrazovanju u osnovnoj i srednjoj školi i Pravilniku o odgovarajućoj vrsti obrazovanja učitelja i stručnih suradnika u osnovnoj školi.

Prijavi priložiti: životopis, diplomu, domovnicu, uvjerenje o nekažnjavanju (ne starije od 6 mjeseci), elektronički zapis HZMO-a.

Prijave s dokumentacijom dostaviti u roku 8 dana od objave natječaja na adresu: Osnovna škola Milna, Milna 73, 21405 Milna.

Na natječaj se mogu javiti osobe oba spola sukladno članku 13. Zakona o ravnopravnosti spolova.$text$,
  adresa_primatelja = 'Milna 73, 21405 Milna',
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8413888.html';

UPDATE contests SET
  radno_mjesto     = 'Učitelj/ica matematike',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$Osnovna škola Gradac raspisuje natječaj za radno mjesto učitelja/ice matematike — 1 izvršitelj/ica, na neodređeno puno radno vrijeme.

Uvjeti: Prema Zakonu o odgoju i obrazovanju u osnovnoj i srednjoj školi i Pravilniku o odgovarajućoj vrsti obrazovanja učitelja.

Prijavi priložiti: životopis, diplomu ili potvrdu o stečenoj stručnoj spremi, domovnicu, uvjerenje o nekažnjavanju (ne starije od 6 mjeseci), elektronički zapis iz matične evidencije HZMO-a.

Prijave s potpunom dokumentacijom dostaviti u roku 8 dana od objave natječaja.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8414417.html';

UPDATE contests SET
  radno_mjesto     = 'Nastavnik/ica hrvatskog jezika',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$Srednja škola Markantuna de Dominisa Rab raspisuje natječaj za nastavnika/icu hrvatskog jezika — 1 izvršitelj/ica, na određeno nepuno radno vrijeme (20 sati tjedno), za školsku godinu 2026./2027.

Uvjeti: VSS, nastavnički smjer ili položena pedagoško-psihološka grupa predmeta, poznavanje rada na računalu.

Uz prijavu priložiti: životopis, dokaz o stečenoj stručnoj spremi, domovnicu, uvjerenje o nekažnjavanju, potvrdu o radnom stažu.

Prijave dostaviti na adresu škole u roku 8 dana od objave u Narodnim novinama.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8414742.html';

UPDATE contests SET
  radno_mjesto     = 'Učitelj/ica tjelesne i zdravstvene kulture',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$OŠ Bariše Granića Meštra, Podspilje raspisuje natječaj za učitelja/icu tjelesne i zdravstvene kulture — 1 izvršitelj/ica, određeno, puno radno vrijeme.

Uvjeti prema Zakonu o odgoju i obrazovanju u OŠ i SŠ. Prijave s dokumentacijom (životopis, diploma, domovnica, uvjerenje o nekažnjavanju) dostaviti u roku 8 dana.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8415112.html';

UPDATE contests SET
  radno_mjesto     = 'Stručni/a suradnik/ica — pedagog/inja',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$Osnovna škola Dugopolje raspisuje natječaj za stručnog/u suradnika/icu — pedagoga/inju — 1 izvršitelj/ica, neodređeno, puno radno vrijeme.

Uvjeti: završen filozofski ili učiteljski fakultet, smjer pedagogije. Prijave s dokumentacijom dostaviti u roku 8 dana od objave natječaja na adresu škole.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8415110.html';

UPDATE contests SET
  radno_mjesto     = 'Učitelj/ica likovne kulture',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$OŠ Poličnik raspisuje natječaj za učitelja/icu likovne kulture — 1 izvršitelj/ica, određeno, nepuno radno vrijeme. Uvjeti prema Pravilniku o odgovarajućoj vrsti obrazovanja. Prijave dostaviti u roku 8 dana.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8415124.html';

UPDATE contests SET
  radno_mjesto     = 'Stručni/a suradnik/ica za zaštitu prirode',
  napomena_kuverte = 'Prijava na javni natječaj – ne otvarati',
  tekst_natjecaja  = $text$Međimurska priroda – javna ustanova za zaštitu prirode raspisuje javni natječaj za stručnog/u suradnika/icu za zaštitu prirode — 1 izvršitelj/ica, neodređeno, puno radno vrijeme.

Uvjeti: VSS prirodoslovna struka (biolog, ekolog i sl.), poznavanje zakonodavstva zaštite prirode, vozačka dozvola B kategorije.

Prijavi priložiti: životopis, domovnicu, presliku diplome, uvjerenje o nekažnjavanju, elektronički zapis HZMO-a. Rok za prijave: 8 dana od objave.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8415176.html';

UPDATE contests SET
  radno_mjesto     = 'Tajnik/ica škole',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$OŠ »Petar Zrinski« Šenkovec raspisuje natječaj za tajnika/icu škole — 1 izvršitelj/ica, neodređeno, puno radno vrijeme.

Uvjeti: SSS ili VSS pravne ili ekonomske struke, radno iskustvo u administraciji, poznavanje rada na računalu. Prijave s dokumentacijom dostaviti u roku 8 dana.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8415180.html';

UPDATE contests SET
  radno_mjesto     = 'Doktor/ica medicine — liječnik/ica obiteljske medicine',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$Dom zdravlja Primorsko-goranske županije raspisuje natječaj za doktora/icu medicine — liječnika/icu obiteljske medicine — 3 izvršitelja/ice, neodređeno, puno radno vrijeme.

Uvjeti: završen medicinski fakultet, položen stručni ispit, specijalizacija iz obiteljske medicine ili u tijeku.

Prijavi priložiti: životopis, diplomu, potvrdu o položenom stručnom ispitu, uvjerenje o nekažnjavanju, domovnicu.

Prijave dostaviti na adresu: Dom zdravlja PGŽ, Krešimirova 52a, 51000 Rijeka, u roku 15 dana od objave.$text$,
  adresa_primatelja = 'Krešimirova 52a, 51000 Rijeka',
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8415193.html';

UPDATE contests SET
  radno_mjesto     = 'Učitelj/ica engleskog jezika',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$OŠ Selca raspisuje natječaj za učitelja/icu engleskog jezika — 1 izvršitelj/ica, određeno, nepuno radno vrijeme. Uvjeti prema Pravilniku. Prijave u roku 8 dana.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8414795.html';

UPDATE contests SET
  radno_mjesto     = 'Učitelj/ica informatike',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$OŠ Zdenka Turkovića, Kutjevo raspisuje natječaj za učitelja/icu informatike — 1 izvršitelj/ica, neodređeno, puno radno vrijeme. Uvjeti: VSS informatičkog smjera. Prijave s dokumentacijom dostaviti u roku 8 dana.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8414826.html';

UPDATE contests SET
  radno_mjesto     = 'Ravnatelj/ica škole',
  napomena_kuverte = 'Prijava na natječaj za ravnatelja – ne otvarati',
  tekst_natjecaja  = $text$OŠ Trnovitica raspisuje natječaj za ravnatelja/icu — 1 izvršitelj/ica, mandat 4 godine. Uvjeti: VSS, 5 godina radnog iskustva u obrazovanju, položen ravnateljski ispit ili obveza polaganja. Prijave u roku 8 dana od objave.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8414859.html';

UPDATE contests SET
  radno_mjesto     = 'Knjižničar/ka',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$OŠ »Ivana Brlić Mažuranić« raspisuje natječaj za knjižničara/ku — 1 izvršitelj/ica, određeno, puno radno vrijeme. Uvjeti: VSS knjižničarskog smjera ili položen stručni ispit. Prijave u roku 8 dana.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8414905.html';

UPDATE contests SET
  radno_mjesto     = 'Učitelj/ica glazbene kulture',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$OŠ dr. Franje Tuđmana Brela raspisuje natječaj za učitelja/icu glazbene kulture — 1 izvršitelj/ica, određeno, nepuno radno vrijeme. Uvjeti prema Pravilniku. Rok: 8 dana od objave.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8415050.html';

UPDATE contests SET
  radno_mjesto     = 'Učitelj/ica kemije',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$OŠ Stjepana Ivičevića, Makarska raspisuje natječaj za učitelja/icu kemije — 1 izvršitelj/ica, neodređeno, puno radno vrijeme. Uvjeti prema Pravilniku o vrsti obrazovanja. Prijave dostaviti u roku 8 dana.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8415049.html';

UPDATE contests SET
  radno_mjesto     = 'Stručni/a suradnik/ica — psiholog/inja',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$OŠ Vjenceslava Novaka, Zagreb raspisuje natječaj za stručnog/u suradnika/icu — psihologa/inju — 1 izvršitelj/ica, neodređeno, puno radno vrijeme. Uvjeti: diplomski studij psihologije, položen stručni ispit. Rok: 8 dana.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8414945.html';

UPDATE contests SET
  radno_mjesto     = 'Učitelj/ica razredne nastave',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$OŠ Berek raspisuje natječaj za učitelja/icu razredne nastave — 1 izvršitelj/ica, određeno, puno radno vrijeme. Uvjeti prema Pravilniku. Rok za prijave: 8 dana.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8415047.html';

UPDATE contests SET
  radno_mjesto     = 'Viši/a referent/ica za komunalno-stambene poslove',
  napomena_kuverte = 'Prijava na javni natječaj – ne otvarati',
  tekst_natjecaja  = $text$Općina Gornji Kneginec raspisuje javni natječaj za višeg/u referenta/icu za komunalno-stambene poslove — 1 izvršitelj/ica, neodređeno, puno radno vrijeme.

Uvjeti: SSS ili VŠS tehničke ili ekonomske struke, 1 godina radnog iskustva, vozačka dozvola B kategorije.

Prijave s dokumentacijom dostaviti u roku 8 dana od objave natječaja. Kandidati koji ne ispunjavaju uvjete neće biti pozvani na razgovor.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8414943.html';

UPDATE contests SET
  radno_mjesto     = 'Učitelj/ica prirode i biologije',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$OŠ Popovac raspisuje natječaj za učitelja/icu prirode i biologije — 1 izvršitelj/ica, određeno, nepuno radno vrijeme. Rok: 8 dana.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8414814.html';

UPDATE contests SET
  radno_mjesto     = 'Nastavnik/ica kliničke prakse',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$Medicinska škola Bjelovar raspisuje natječaj za nastavnika/icu kliničke prakse — 2 izvršitelja/ice, neodređeno, puno radno vrijeme. Uvjeti: VSS medicinska struka, položen stručni ispit, pedagoška naobrazba. Rok: 8 dana.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8414855.html';

UPDATE contests SET
  radno_mjesto     = 'Viši/a savjetnik/ica za europske fondove',
  napomena_kuverte = 'Prijava na javni natječaj – ne otvarati',
  tekst_natjecaja  = $text$Krapinsko-zagorska županija raspisuje javni natječaj za višeg/u savjetnika/icu za europske fondove — 1 izvršitelj/ica, neodređeno, puno radno vrijeme.

Uvjeti: VSS, 4 godine radnog iskustva na istim poslovima, poznavanje EU strukturnih fondova, napredno znanje engleskog jezika, vozačka dozvola B kategorije.

Prijave s dokumentacijom (životopis, diploma, dokaz o radnom iskustvu, uvjerenje o nekažnjavanju) dostaviti u roku 8 dana.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8414884.html';

UPDATE contests SET
  radno_mjesto     = 'Komunalni redar',
  napomena_kuverte = 'Prijava na javni natječaj – ne otvarati',
  tekst_natjecaja  = $text$Grad Novi Vinodolski raspisuje javni natječaj za komunalnog redara — 1 izvršitelj/ica, neodređeno, puno radno vrijeme. Uvjeti: SSS, 1 godina radnog iskustva, vozačka dozvola. Rok: 8 dana.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8414889.html';

UPDATE contests SET
  radno_mjesto     = 'Medicinska sestra / medicinski tehničar',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$Nacionalna memorijalna bolnica »Dr. Juraj Njavro« Vukovar raspisuje natječaj za medicinsku sestru / medicinskog tehničara — 5 izvršitelja/ica, neodređeno, puno radno vrijeme.

Uvjeti: SSS ili VŠS medicinska struka, položen stručni ispit, odobrenje za rad nadležne komore. Poželjno iskustvo na internističkim odjelima.

Prijave s dokumentacijom dostaviti u roku 15 dana od objave na adresu bolnice.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8414900.html';

UPDATE contests SET
  radno_mjesto     = 'Istraživač/ica — znanstveni/a suradnik/ica',
  napomena_kuverte = 'Prijava na natječaj – ne otvarati',
  tekst_natjecaja  = $text$Institut za društvena istraživanja u Zagrebu raspisuje natječaj za istraživača/icu — znanstvenog/u suradnika/icu — 2 izvršitelja/ice, određeno (3 godine s mogućnošću produženja), puno radno vrijeme.

Uvjeti: doktorat društvenih ili humanističkih znanosti, objavljen najmanje jedan rad u indeksiranoj bazi, iskustvo u projektnom istraživanju.

Prijave s dokumentacijom (životopis, popis objavljenih radova, domovnica, uvjerenje o nekažnjavanju) dostaviti u roku 30 dana.$text$,
  updated_at        = now()
WHERE izvor_link = 'https://narodne-novine.nn.hr/clanci/oglasi/o8414940.html';
