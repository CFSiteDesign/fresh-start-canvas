-- Add TikTok as a second outreach channel on prospects (Instagram stays the first).

-- 1. ig_username becomes optional; its UNIQUE constraint is kept as-is.
ALTER TABLE public.prospects ALTER COLUMN ig_username DROP NOT NULL;

-- 2. platform: which channel(s) the prospect was sourced on.
ALTER TABLE public.prospects ADD COLUMN platform text NOT NULL DEFAULT 'instagram';
ALTER TABLE public.prospects ADD CONSTRAINT prospects_platform_check CHECK (platform IN ('instagram', 'tiktok'));

-- 3. TikTok handle, unique only where present.
ALTER TABLE public.prospects ADD COLUMN tiktok_username text;
CREATE UNIQUE INDEX prospects_tiktok_username_key ON public.prospects (tiktok_username) WHERE tiktok_username IS NOT NULL;

-- 4. TikTok follower count; existing followers column stays Instagram-only.
ALTER TABLE public.prospects ADD COLUMN tiktok_followers integer;

-- 5. At least one handle must be present.
ALTER TABLE public.prospects ADD CONSTRAINT prospects_handle_check CHECK (ig_username IS NOT NULL OR tiktok_username IS NOT NULL);

COMMENT ON COLUMN public.prospects.followers IS 'Instagram follower count (TikTok count lives in tiktok_followers)';
COMMENT ON COLUMN public.prospects.platform IS 'Outreach channel the prospect was sourced on: instagram or tiktok';