-- Migration 012: Add uvjeti column to contests
ALTER TABLE public.contests ADD COLUMN IF NOT EXISTS uvjeti TEXT;

-- INSERT Osnovna škola Dugopolje — ravnatelj/ica
INSERT INTO contests (
  naslov, institucija, odjel, adresa_primatelja, rok_prijave,
  izvor_link, nn_broj, radno_mjesto,
  uvjeti, dokumenti_zahtjevi, tekst_natjecaja, napomena_kuverte,
  aktivan, created_at, updated_at
) VALUES (
  'Natječaj za imenovanje ravnatelja/ice',
  'Osnovna škola Dugopolje',
  NULL,
  'Stepinčeva 4, 21204 Dugopolje',
  '2026-05-23',
  'https://narodne-novine.nn.hr/clanci/oglasi/o8415110.html',
  'NN 50/2026',
  'Ravnatelj/ica',
  $uvjeti$1) završen studij odgovarajuće vrste za rad na radnom mjestu učitelja, nastavnika ili stručnog suradnika u školskoj ustanovi u kojoj se imenuje za ravnatelja, a koji može biti:
a) sveučilišni diplomski studij ili
b) integrirani preddiplomski i diplomski sveučilišni studij ili
c) specijalistički diplomski stručni studij;
d) položen stručni ispit za učitelja, nastavnika ili stručnog suradnika, osim u slučaju iz članka 157. stavaka 1. i 2. Zakona o odgoju i obrazovanju u osnovnoj i srednjoj školi.

2) uvjete propisane člankom 106. Zakona o odgoju i obrazovanju u osnovnoj i srednjoj školi.

3) najmanje osam godina radnog iskustva u školskim ili drugim ustanovama u sustavu obrazovanja ili u tijelima državne uprave nadležnim za obrazovanje, od čega najmanje pet godina na odgojno-obrazovnim poslovima u školskim ustanovama.

Osim osobe koja je završila neki od studija iz stavka 1. točke 1. ovoga članka, ravnatelj osnovne škole može biti i osoba koja je završila stručni četverogodišnji studij za učitelje kojim se stječe 240 ECTS bodova.$uvjeti$,
  $docs$– životopis
– diplomu odnosno dokaz o stečenoj stručnoj spremi
– dokaz o državljanstvu
– dokaz o položenom stručnom ispitu odnosno da je osoba oslobođena obveze polaganja
– dokaz o radnom iskustvu (potvrda ili elektronički zapis HZMO-a i potvrda školske ustanove o vrsti i trajanju poslova)
– program rada za mandatno razdoblje
– uvjerenje da se protiv osobe ne vodi kazneni postupak glede zapreka za zasnivanje radnog odnosa iz članka 106. Zakona o odgoju i obrazovanju u osnovnoj i srednjoj školi (ne starije od 8 dana)
– dokaz o obavljanju poslova ravnatelja u najmanje drugom uzastopnom mandatu za osobe koje se kandidiraju na temelju stavka 3. članka 126. ZOOOSŠ-a (odluke o imenovanju)

Kandidati mogu priložiti dokaz o dodatnim kompetencijama: poznavanju stranog jezika, osnovnim digitalnim vještinama i iskustvu rada na projektima.$docs$,
  $tekst$Na temelju članka 126. Zakona o odgoju i obrazovanju u osnovnoj i srednjoj školi, Školski odbor Osnovne škole Dugopolje objavljuje

NATJEČAJ
za imenovanje ravnatelja/ice Osnovne škole Dugopolje

Za ravnatelja/icu škole može biti imenovana osoba koja, osim općih uvjeta propisanih zakonom koji uređuje opće upravne postupke, ispunjava i sljedeće posebne uvjete:

1) završen studij odgovarajuće vrste za rad na radnom mjestu učitelja, nastavnika ili stručnog suradnika u školskoj ustanovi u kojoj se imenuje za ravnatelja, a koji može biti:
a) sveučilišni diplomski studij ili
b) integrirani preddiplomski i diplomski sveučilišni studij ili
c) specijalistički diplomski stručni studij;
d) položen stručni ispit za učitelja, nastavnika ili stručnog suradnika, osim u slučaju iz članka 157. stavaka 1. i 2. Zakona o odgoju i obrazovanju u osnovnoj i srednjoj školi.

2) uvjete propisane člankom 106. Zakona o odgoju i obrazovanju u osnovnoj i srednjoj školi.

3) najmanje osam godina radnog iskustva u školskim ili drugim ustanovama u sustavu obrazovanja ili u tijelima državne uprave nadležnim za obrazovanje, od čega najmanje pet godina na odgojno-obrazovnim poslovima u školskim ustanovama.

Osim osobe koja je završila neki od studija iz stavka 1. točke 1. ovoga članka, ravnatelj osnovne škole može biti i osoba koja je završila stručni četverogodišnji studij za učitelje kojim se stječe 240 ECTS bodova.

Uz pisanu prijavu na natječaj kandidati su obvezni priložiti u izvorniku ili ovjerenom presliku sljedeću dokumentaciju:
– životopis
– diplomu odnosno dokaz o stečenoj stručnoj spremi
– dokaz o državljanstvu
– dokaz o položenom stručnom ispitu odnosno da je osoba oslobođena obveze polaganja
– dokaz o radnom iskustvu (potvrda ili elektronički zapis HZMO-a i potvrda školske ustanove o vrsti i trajanju poslova)
– program rada za mandatno razdoblje
– uvjerenje da se protiv osobe ne vodi kazneni postupak glede zapreka za zasnivanje radnog odnosa iz članka 106. Zakona o odgoju i obrazovanju u osnovnoj i srednjoj školi (ne starije od 8 dana)
– dokaz o obavljanju poslova ravnatelja u najmanje drugom uzastopnom mandatu za osobe koje se kandidiraju na temelju stavka 3. članka 126. ZOOOSŠ-a (odluke o imenovanju).

Kandidati mogu priložiti dokaz o dodatnim kompetencijama: poznavanju stranog jezika, osnovnim digitalnim vještinama i iskustvu rada na projektima.

Na natječaj se mogu prijaviti osobe obaju spolova. Nepotpune i nepravovremene prijave neće se razmatrati.

Prijave s potpunom dokumentacijom dostavljaju se na adresu: Osnovna škola Dugopolje, Stepinčeva 4, 21204 Dugopolje, s naznakom: »Natječaj za ravnatelja/icu – ne otvaraj«.

Rok za podnošenje prijave je 8 dana od dana objave natječaja u Narodnim novinama (objava: 15. svibnja 2026.).

O rezultatima natječaja kandidati će biti obaviješteni u roku od 45 dana od dana isteka roka za podnošenje prijava.

Klasa: 007-03/26-01/01
Urbroj: 2181-305-26-2
Dugopolje, 6. V. 2026.
Predsjednik Školskog odbora: [potpis]$tekst$,
  'Natječaj za ravnatelja/icu – ne otvaraj',
  true,
  now(),
  now()
)
ON CONFLICT (izvor_link) DO UPDATE SET
  uvjeti           = EXCLUDED.uvjeti,
  dokumenti_zahtjevi = EXCLUDED.dokumenti_zahtjevi,
  tekst_natjecaja  = EXCLUDED.tekst_natjecaja,
  radno_mjesto     = EXCLUDED.radno_mjesto,
  napomena_kuverte = EXCLUDED.napomena_kuverte,
  updated_at       = now();
