-- 006_contests_nn_broj.sql — Broj NN izdanja za svaki natječaj
ALTER TABLE public.contests ADD COLUMN IF NOT EXISTS nn_broj TEXT;
CREATE INDEX IF NOT EXISTS contests_nn_broj_idx ON contests(nn_broj);
