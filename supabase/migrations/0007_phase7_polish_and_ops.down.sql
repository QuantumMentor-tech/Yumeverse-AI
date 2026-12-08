-- Down migration for 0007_phase7_polish_and_ops.sql

DROP INDEX IF EXISTS public.idx_messages_selected_turn;
DROP INDEX IF EXISTS public.idx_characters_public_browse;

DROP TABLE IF EXISTS public.invite_codes;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_preferred_genres_max_3;
ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS onboarding_completed_at,
  DROP COLUMN IF EXISTS preferred_genres;
