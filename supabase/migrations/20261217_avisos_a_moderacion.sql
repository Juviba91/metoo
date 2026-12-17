-- Un correo a moderación cada vez que pasa algo nuevo: una persona crea su
-- perfil, una asociación crea un grupo o convoca un encuentro.
--
-- Ya avisaban (migraciones anteriores): un reporte, un mensaje al equipo, una
-- asociación que pide el alta y el feedback. Se usa el mismo destino
-- (`moderacion_email` del vault, o juan@bay-apps.com).
--
-- Un aviso nunca puede romper lo que lo provoca: si falla, se anota y se sigue
-- (un registro o un grupo no se pierden porque no salga un correo). Solo alias,
-- lado y nombres: ni correo ni nada de lo que alguien haya escrito.
--
-- Se puede ejecutar más de una vez sin efecto.

CREATE OR REPLACE FUNCTION public.escapar_html(p text)
RETURNS text
LANGUAGE sql IMMUTABLE
AS $$ SELECT replace(replace(replace(coalesce(p, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;') $$;

CREATE OR REPLACE FUNCTION public.avisar_a_moderacion(p_asunto text, p_html text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_destino text;
BEGIN
  SELECT decrypted_secret INTO v_destino FROM vault.decrypted_secrets WHERE name = 'moderacion_email';
  PERFORM encolar_correo_a(coalesce(v_destino, 'juan@bay-apps.com'), p_asunto, p_html);
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'avisar_a_moderacion falló: %', SQLERRM;
END;
$$;

REVOKE ALL ON FUNCTION public.avisar_a_moderacion(text, text) FROM PUBLIC, anon, authenticated;

-- ─── una persona nueva ────────────────────────────────────────────────────
-- Deferido al final de la transacción: la cuenta de una asociación inserta su
-- perfil y luego su fila en `organizaciones`, y esa ya avisa por su cuenta.

CREATE OR REPLACE FUNCTION public.avisar_perfil_nuevo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM organizaciones WHERE profile_id = NEW.id) THEN
    RETURN NULL;
  END IF;
  -- Las cuentas de prueba no cuentan.
  IF EXISTS (SELECT 1 FROM auth.users u WHERE u.id = NEW.id AND u.email LIKE '%@test.local') THEN
    RETURN NULL;
  END IF;

  PERFORM avisar_a_moderacion(
    'Nueva persona en metoo',
    '<p><strong>' || escapar_html(NEW.alias) || '</strong> ha creado su perfil ('
      || CASE WHEN NEW.role = 'seeker' THEN 'busca apoyo' ELSE 'quiere acompañar' END
      || ').</p><p><a href="https://www.metoonetwork.xyz/admin">Verlo en el panel →</a></p>'
  );
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.avisar_perfil_nuevo() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'profiles_avisar_nuevo' AND NOT tgisinternal) THEN
    CREATE CONSTRAINT TRIGGER profiles_avisar_nuevo
      AFTER INSERT ON public.profiles
      DEFERRABLE INITIALLY DEFERRED
      FOR EACH ROW EXECUTE FUNCTION public.avisar_perfil_nuevo();
  END IF;
END
$$;

-- ─── un grupo nuevo ───────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.avisar_grupo_nuevo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_org text;
BEGIN
  SELECT nombre INTO v_org FROM organizaciones WHERE profile_id = NEW.organizacion_id;
  PERFORM avisar_a_moderacion(
    'Grupo nuevo en metoo',
    '<p><strong>' || escapar_html(coalesce(v_org, 'Una asociación')) || '</strong> ha creado el grupo <strong>'
      || escapar_html(NEW.nombre) || '</strong>.</p><p><a href="https://www.metoonetwork.xyz/admin">Verlo en el panel →</a></p>'
  );
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.avisar_grupo_nuevo() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'grupos_avisar_nuevo' AND NOT tgisinternal) THEN
    CREATE TRIGGER grupos_avisar_nuevo
      AFTER INSERT ON public.grupos
      FOR EACH ROW EXECUTE FUNCTION public.avisar_grupo_nuevo();
  END IF;
END
$$;

-- ─── un encuentro nuevo ───────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.avisar_encuentro_nuevo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_org text;
BEGIN
  SELECT nombre INTO v_org FROM organizaciones WHERE profile_id = NEW.organizacion_id;
  PERFORM avisar_a_moderacion(
    'Encuentro nuevo en metoo',
    '<p><strong>' || escapar_html(coalesce(v_org, 'Una asociación')) || '</strong> ha convocado <strong>'
      || escapar_html(NEW.titulo) || '</strong>.</p><p><a href="https://www.metoonetwork.xyz/admin">Verlo en el panel →</a></p>'
  );
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.avisar_encuentro_nuevo() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'encuentros_avisar_nuevo' AND NOT tgisinternal) THEN
    CREATE TRIGGER encuentros_avisar_nuevo
      AFTER INSERT ON public.encuentros
      FOR EACH ROW EXECUTE FUNCTION public.avisar_encuentro_nuevo();
  END IF;
END
$$;
