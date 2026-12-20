BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.admin, public.admin_meta IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.admin WHERE email <> 'admin@example.com')
    OR EXISTS (SELECT 1 FROM public.admin_meta WHERE password_hash IS NOT NULL OR password_salt IS NOT NULL) THEN
    RAISE EXCEPTION 'Found additional administrators or stored credentials. Aborting removal.';
  END IF;
END $$;
DROP TABLE public.admin_meta, public.admin;
DROP TYPE public.admin_status;
COMMIT;
