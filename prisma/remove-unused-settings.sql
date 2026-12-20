BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.user_setting, public.system_setting, public.setting_option, public.setting IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.user_setting)
    OR EXISTS (SELECT 1 FROM public.system_setting)
    OR EXISTS (SELECT 1 FROM public.setting_option)
    OR EXISTS (SELECT 1 FROM public.setting) THEN
    RAISE EXCEPTION 'Settings tables contain data. Aborting cleanup.';
  END IF;
END $$;
DROP TABLE public.user_setting, public.system_setting, public.setting_option, public.setting;
DROP TYPE public.setting_context, public.setting_type;
COMMIT;
