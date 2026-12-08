-- Phase 7: Onboarding preferred genres, invite codes, and query-plan indexes

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS preferred_genres text[] NULL,
  ADD COLUMN IF NOT EXISTS onboarding_completed_at timestamptz NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_preferred_genres_max_3'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_preferred_genres_max_3
      CHECK (preferred_genres IS NULL OR cardinality(preferred_genres) <= 3);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.invite_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_hash text NOT NULL UNIQUE,
  label text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  used_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invite_codes_staff_select" ON public.invite_codes;
CREATE POLICY "invite_codes_staff_select"
  ON public.invite_codes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('moderator', 'admin')
    )
  );

DROP POLICY IF EXISTS "invite_codes_admin_insert" ON public.invite_codes;
CREATE POLICY "invite_codes_admin_insert"
  ON public.invite_codes FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "invite_codes_admin_update" ON public.invite_codes;
CREATE POLICY "invite_codes_admin_update"
  ON public.invite_codes FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

-- Task 7.5: Slow-query indexes for public browse and selected conversation messages
CREATE INDEX IF NOT EXISTS idx_characters_public_browse
  ON public.characters (is_public, content_rating, chat_count DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_messages_selected_turn
  ON public.messages (conversation_id, is_selected, created_at)
  WHERE is_selected = true;
