-- ============================================================
-- seed.sql — izmišljeni podaci za lokalni razvoj i snimke zaslona
-- Pokrenuti SAMO na lokalnoj bazi, nakon svih migracija.
-- Ustanove, osobe, adrese i OIB-i su izmišljeni.
-- Prijava: ana@example.com ili admin@example.com, lozinka demo-lozinka
-- ============================================================

INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
SELECT '00000000-0000-0000-0000-000000000000', v.id::uuid, 'authenticated', 'authenticated', v.email,
       extensions.crypt('demo-lozinka', extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}', jsonb_build_object('ime', v.ime, 'prezime', v.prezime),
       now(), now(), '', '', '', ''
FROM (VALUES
  ('a0000000-0000-4000-8000-000000000001', 'ana@example.com',   'Ana',   'Primjer'),
  ('a0000000-0000-4000-8000-000000000002', 'admin@example.com', 'Demo',  'Admin'),
  ('a0000000-0000-4000-8000-000000000003', 'ivo@example.com',   'Ivo',   'Ogledni')
) AS v(id, email, ime, prezime);

INSERT INTO auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
SELECT id::text, id, jsonb_build_object('sub', id::text, 'email', email), 'email', now(), now(), now()
FROM auth.users WHERE email IN ('ana@example.com', 'admin@example.com', 'ivo@example.com');

-- Retke u public.users stvara trigger on_auth_user_created
UPDATE public.users SET adresa_posiljatelja = 'Izmišljena ulica 12, 10000 Zagreb', oib = '00000000001' WHERE email = 'ana@example.com';
UPDATE public.users SET adresa_posiljatelja = 'Ogledni put 7, 21000 Split', oib = '00000000002' WHERE email = 'ivo@example.com';
UPDATE public.users SET is_admin = true WHERE email = 'admin@example.com';

INSERT INTO public.contests (
  id, naslov, institucija, odjel, adresa_primatelja, rok_prijave, nn_broj, radno_mjesto,
  lokacija, vrsta_ugovora, izvor, uvjeti, dokumenti_zahtjevi, tekst_natjecaja, napomena_kuverte, created_at
) VALUES
('c0000000-0000-4000-8000-000000000001', 'Natječaj za radno mjesto učitelja matematike', 'Osnovna škola Zvjezdano Polje', NULL,
 'Zvjezdana ulica 1, 10000 Zagreb', CURRENT_DATE + 9, 'NN (demo)', 'Učitelj/ica matematike', 'Zagreb', 'Neodređeno', 'NN',
 'Završen diplomski studij matematike, nastavnički smjer. Poznavanje rada na računalu.',
 'životopis, diploma, domovnica, uvjerenje o nekažnjavanju, elektronički zapis HZMO-a',
 'Osnovna škola Zvjezdano Polje raspisuje natječaj za radno mjesto učitelja/ice matematike, 1 izvršitelj/ica, na neodređeno puno radno vrijeme. Prijave se dostavljaju poštom u roku od osam dana od objave. Ovo je izmišljeni oglas za demonstraciju.',
 'Za natječaj – učitelj matematike – ne otvarati', now() - interval '1 day'),
('c0000000-0000-4000-8000-000000000002', 'Javni natječaj za prijam u službu', 'Grad Lipova Dolina', 'Upravni odjel za financije',
 'Trg lipa 3, 21000 Split', CURRENT_DATE + 5, 'NN (demo)', 'Viši/a stručni/a suradnik/ica za proračun', 'Split', 'Neodređeno', 'NN',
 'Sveučilišni diplomski studij ekonomske struke, jedna godina iskustva, položen državni ispit.',
 'životopis, diploma, domovnica, potvrda o radnom stažu',
 'Grad Lipova Dolina prima u službu višeg stručnog suradnika za proračun na neodređeno vrijeme, uz probni rad od tri mjeseca. Ovo je izmišljeni oglas za demonstraciju.',
 'Prijava na javni natječaj – ne otvarati', now() - interval '2 days'),
('c0000000-0000-4000-8000-000000000003', 'Natječaj za medicinsku sestru', 'Dom zdravlja Sunčana Obala', NULL,
 'Obalni put 20, 51000 Rijeka', CURRENT_DATE + 2, NULL, 'Medicinska sestra / tehničar', 'Rijeka', 'Određeno', 'HZZ',
 'Srednja medicinska škola i odobrenje za samostalan rad.', 'životopis, svjedodžba, domovnica',
 'Dom zdravlja Sunčana Obala traži medicinsku sestru ili tehničara, zamjena za bolovanje. Ovo je izmišljeni oglas za demonstraciju.',
 'Za natječaj – ne otvarati', now() - interval '3 days'),
('c0000000-0000-4000-8000-000000000004', 'Natječaj za knjižničara', 'Gradska knjižnica Tihi Kut', NULL,
 'Knjiška ulica 5, 31000 Osijek', CURRENT_DATE + 12, 'NN (demo)', 'Diplomirani/a knjižničar/ka', 'Osijek', 'Neodređeno', 'NN',
 'Diplomski studij knjižničarstva.', 'životopis, diploma, domovnica',
 'Gradska knjižnica Tihi Kut raspisuje natječaj za knjižničara na neodređeno puno radno vrijeme. Ovo je izmišljeni oglas za demonstraciju.',
 'Natječaj – knjižničar', now() - interval '4 days'),
('c0000000-0000-4000-8000-000000000005', 'Natječaj za odgojitelja predškolske djece', 'Dječji vrtić Papirnati Brod', NULL,
 'Brodska staza 8, 23000 Zadar', CURRENT_DATE + 7, NULL, 'Odgojitelj/ica predškolske djece', 'Zadar', 'Određeno', 'HZZ',
 'Završen studij ranog i predškolskog odgoja.', 'životopis, diploma, uvjerenje o nekažnjavanju',
 'Dječji vrtić Papirnati Brod zapošljava dva odgojitelja na određeno vrijeme. Ovo je izmišljeni oglas za demonstraciju.',
 'Natječaj – odgojitelj', now() - interval '5 days');

INSERT INTO public.applications (
  id, user_id, contest_id, status_placanja, status_slanja, tracking_code, final_pdf_path, created_at, paid_at, sent_at, uruceno_at
) VALUES
('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002',
 'paid', 'poslano', 'DEMO000000001HR', NULL, now() - interval '2 days', now() - interval '47 hours', now() - interval '1 day', NULL),
('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000004',
 'paid', 'uruceno', 'DEMO000000002HR', NULL, now() - interval '4 days', now() - interval '95 hours', now() - interval '3 days', now() - interval '1 day'),
('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000005',
 'unpaid', 'u_obradi', NULL, NULL, now() - interval '3 hours', NULL, NULL, NULL),
('b0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000003',
 'paid', 'u_obradi', NULL, 'final/demo.pdf', now() - interval '6 hours', now() - interval '5 hours', NULL, NULL);

INSERT INTO public.documents (application_id, storage_path, document_type, redoslijed_ispisa, naziv_datoteke, velicina_bytes, page_count)
SELECT a.id, 'demo/' || a.id || '/' || d.naziv, d.vrsta, d.red, d.naziv, d.bajtovi, d.stranice
FROM public.applications a
CROSS JOIN (VALUES
  ('zivotopis', 0, 'zivotopis.pdf', 184320, 2),
  ('diploma', 1, 'diploma.pdf', 512000, 1),
  ('domovnica', 2, 'domovnica.pdf', 204800, 1)
) AS d(vrsta, red, naziv, bajtovi, stranice)
WHERE a.id::text LIKE 'b0000000-0000-4000-8000-%';

INSERT INTO storage.buckets (id, name, public)
VALUES ('documents-private', 'documents-private', false), ('final-pdfs-private', 'final-pdfs-private', false)
ON CONFLICT DO NOTHING;
