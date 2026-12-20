BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.user_meta IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.user_meta WHERE google_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Linked Google accounts exist. Aborting removal.';
  END IF;
END $$;
ALTER TABLE public.user_meta DROP COLUMN google_id;
COMMIT;
