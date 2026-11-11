-- BAQ-224: registro idempotente y atómico del ADMIN inicial de una empresa.
-- Solo la Edge Function, con el contexto service_role, puede usar estos objetos.
BEGIN;

CREATE TABLE IF NOT EXISTS public.planner_company_admin_requests (
  id uuid PRIMARY KEY,
  requested_by uuid NOT NULL,
  admin_email text NOT NULL,
  company_name text NOT NULL,
  company_logo text,
  company_location text,
  auth_user_id uuid,
  auth_user_created boolean NOT NULL DEFAULT false,
  company_id uuid,
  profile_id uuid,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'completed', 'failed')),
  last_error_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT planner_company_admin_completed_fields CHECK (
    status <> 'completed' OR (auth_user_id IS NOT NULL AND company_id IS NOT NULL AND profile_id IS NOT NULL)
  )
);

ALTER TABLE public.planner_company_admin_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planner_company_admin_requests FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.planner_company_admin_requests FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.planner_company_admin_requests TO service_role;

CREATE OR REPLACE FUNCTION public.planner_complete_company_admin_request(
  p_request_id uuid,
  p_auth_user_id uuid,
  p_auth_user_created boolean
)
RETURNS TABLE(company_id uuid, profile_id uuid, status text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_request public.planner_company_admin_requests%ROWTYPE;
  v_company_id uuid;
  v_profile_id uuid;
BEGIN
  SELECT * INTO v_request
  FROM public.planner_company_admin_requests AS request
  WHERE request.id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'provision_request_not_found';
  END IF;

  IF v_request.status = 'completed' THEN
    RETURN QUERY SELECT v_request.company_id, v_request.profile_id, v_request.status;
    RETURN;
  END IF;

  IF v_request.status <> 'pending' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'provision_request_not_pending';
  END IF;

  IF p_auth_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'auth_user_id_required';
  END IF;

  IF v_request.auth_user_id IS NOT NULL AND v_request.auth_user_id <> p_auth_user_id THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'auth_user_id_mismatch';
  END IF;

  -- Serializa intentos concurrentes para el mismo correo incluso si usan
  -- distintas claves de idempotencia; solo puede existir un perfil Planner.
  PERFORM pg_advisory_xact_lock(hashtextextended(lower(v_request.admin_email), 0));

  IF EXISTS (
    SELECT 1 FROM public."Usuarios" AS u
    WHERE lower(u.email) = lower(v_request.admin_email)
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'planner_profile_already_exists';
  END IF;

  v_company_id := gen_random_uuid();
  INSERT INTO public."Empresas" (id, nombre, logo, ubicacion)
  VALUES (v_company_id, v_request.company_name, v_request.company_logo, v_request.company_location);

  v_profile_id := gen_random_uuid();
  INSERT INTO public."Usuarios" (id, created_at, email, rol, empresa_id, permisos)
  VALUES (
    v_profile_id,
    now(),
    lower(v_request.admin_email),
    'ADMIN',
    v_company_id,
    ARRAY[v_company_id]::uuid[]
  );

  UPDATE public.planner_company_admin_requests AS request
  SET auth_user_id = p_auth_user_id,
      auth_user_created = p_auth_user_created,
      company_id = v_company_id,
      profile_id = v_profile_id,
      status = 'completed',
      last_error_code = NULL,
      updated_at = now()
  WHERE request.id = p_request_id;

  RETURN QUERY SELECT v_company_id, v_profile_id, 'completed'::text;
END;
$$;

REVOKE ALL ON FUNCTION public.planner_complete_company_admin_request(uuid, uuid, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.planner_complete_company_admin_request(uuid, uuid, boolean)
  TO service_role;

COMMENT ON TABLE public.planner_company_admin_requests IS
  'BAQ-224: claves idempotentes para altas compensadas de empresa y ADMIN desde el backend confiable.';
COMMENT ON FUNCTION public.planner_complete_company_admin_request(uuid, uuid, boolean) IS
  'BAQ-224: crea empresa y perfil ADMIN en una única transacción; solo invocable por service_role.';

NOTIFY pgrst, 'reload schema';
COMMIT;
