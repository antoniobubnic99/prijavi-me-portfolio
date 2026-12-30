-- Migration 012: Add uvjeti column to contests
ALTER TABLE public.contests ADD COLUMN IF NOT EXISTS uvjeti TEXT;
