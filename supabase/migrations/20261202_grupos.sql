-- Grupos de organizaciones.
--
-- Una organización (asociación, institución) es una cuenta aparte: no sale como
-- voluntario ni como quien busca apoyo. La marca el admin a mano (no hay alta
-- propia): así nadie puede hacerse pasar por una asociación. La primera, de
-- prueba, es la Asociación Siette.
--
-- La organización crea grupos de un tema. La gente entra si el grupo es
-- abierto, o con el enlace de invitación si no. Dentro, todos hablan entre sí
-- (en vivo, como el chat del equipo) y comparten material. La organización lo
-- ve todo: los miembros, los mensajes (también los que oculta) y el material
-- pendiente. Oculta mensajes, saca a gente y aprueba el material que sube
-- cualquiera antes de que lo vean los demás. Al unirse, la persona lo acepta
-- de forma expresa (`grupo_miembros.consentimiento_en`).
--
-- Los archivos van a un almacenamiento privado (`grupos`) sin políticas: solo
-- lo toca el servidor con la clave de servicio, después de comprobar con la
-- sesión de la persona que puede (las políticas de `grupo_materiales`).
--
-- Se puede ejecutar más de una vez sin efecto.

-- ─── tablas ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.organizaciones (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  nombre text NOT NULL CHECK (char_length(nombre) BETWEEN 2 AND 120),
  verificada_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.grupos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- RESTRICT: quitar la marca de organización no puede llevarse por delante
  -- sus grupos con todo lo escrito dentro.
  organizacion_id uuid NOT NULL REFERENCES public.organizaciones(profile_id) ON DELETE RESTRICT,
  hashtag_id uuid NOT NULL REFERENCES public.hashtags(id) ON DELETE RESTRICT,
  nombre text NOT NULL CHECK (char_length(nombre) BETWEEN 3 AND 80),
  descripcion text CHECK (descripcion IS NULL OR char_length(descripcion) <= 500),
  abierto boolean NOT NULL DEFAULT true,
  creado_en timestamptz NOT NULL DEFAULT now(),
  archivado_en timestamptz
);

-- El código de invitación, aparte: si fuera una columna de `grupos`, revocarla
-- no serviría de nada con el SELECT de la tabla concedido (ver CLAUDE.md). Sin
-- políticas: solo se lee por funciones.
CREATE TABLE IF NOT EXISTS public.grupo_invitaciones (
  grupo_id uuid PRIMARY KEY REFERENCES public.grupos(id) ON DELETE CASCADE,
  codigo text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text, '-', ''),
  creado_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.grupo_miembros (
  grupo_id uuid NOT NULL REFERENCES public.grupos(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  unido_en timestamptz NOT NULL DEFAULT now(),
  -- Cuándo aceptó que la organización ve quién está y lo que se escribe.
  consentimiento_en timestamptz NOT NULL,
  -- Hasta dónde ha leído: lo de después cuenta como «sin leer».
  leido_hasta timestamptz NOT NULL DEFAULT now(),
  -- Sacado por la organización: no vuelve a entrar aunque el grupo sea abierto.
  expulsado_en timestamptz,
  PRIMARY KEY (grupo_id, profile_id)
);
CREATE INDEX IF NOT EXISTS grupo_miembros_perfil ON public.grupo_miembros (profile_id);

CREATE TABLE IF NOT EXISTS public.grupo_mensajes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  grupo_id uuid NOT NULL REFERENCES public.grupos(id) ON DELETE CASCADE,
  autor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  contenido text NOT NULL CHECK (char_length(contenido) BETWEEN 1 AND 2000),
  creado_en timestamptz NOT NULL DEFAULT now(),
  -- Ocultado por la organización: los miembros dejan de verlo, ella no.
  oculto_en timestamptz
);
CREATE INDEX IF NOT EXISTS grupo_mensajes_hilo ON public.grupo_mensajes (grupo_id, creado_en);

CREATE TABLE IF NOT EXISTS public.grupo_materiales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  grupo_id uuid NOT NULL REFERENCES public.grupos(id) ON DELETE CASCADE,
  -- SET NULL: si quien lo subió se da de baja, lo publicado se queda sin autor.
  autor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  titulo text NOT NULL CHECK (char_length(titulo) BETWEEN 2 AND 120),
  url text CHECK (url IS NULL OR url ~ '^https?://'),
  archivo_path text,
  archivo_nombre text,
  estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'publicado')),
  creado_en timestamptz NOT NULL DEFAULT now(),
  revisado_en timestamptz,
  -- O un enlace o un archivo, uno de los dos.
  CHECK ((url IS NULL) <> (archivo_path IS NULL)),
  -- El archivo tiene que estar en la carpeta de su grupo.
  CHECK (archivo_path IS NULL OR archivo_path LIKE grupo_id::text || '/%')
);
CREATE INDEX IF NOT EXISTS grupo_materiales_grupo ON public.grupo_materiales (grupo_id, creado_en);

-- Un reporte puede ser de un mensaje de grupo.
ALTER TABLE public.reports
  ADD COLUMN IF NOT EXISTS grupo_mensaje_id bigint REFERENCES public.grupo_mensajes(id) ON DELETE SET NULL;

-- ─── quién es quién (para las políticas) ──────────────────────────────────
-- SECURITY DEFINER para que las políticas de `grupo_miembros` puedan
-- preguntar por la propia tabla sin entrar en bucle.

CREATE OR REPLACE FUNCTION public.es_miembro_grupo(p_grupo uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM grupo_miembros
     WHERE grupo_id = p_grupo AND profile_id = auth.uid() AND expulsado_en IS NULL
  )
$$;

CREATE OR REPLACE FUNCTION public.es_dueno_grupo(p_grupo uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (SELECT 1 FROM grupos WHERE id = p_grupo AND organizacion_id = auth.uid())
$$;

-- Bloqueo en cualquiera de los dos sentidos. `blocks` solo deja ver los tuyos,
-- y aquí hace falta saber también si te han bloqueado.
CREATE OR REPLACE FUNCTION public.bloqueo_con(p_otro uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM blocks
     WHERE (blocker_id = auth.uid() AND blocked_id = p_otro)
        OR (blocker_id = p_otro AND blocked_id = auth.uid())
  )
$$;

REVOKE ALL ON FUNCTION public.es_miembro_grupo(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.es_dueno_grupo(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bloqueo_con(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.es_miembro_grupo(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.es_dueno_grupo(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bloqueo_con(uuid) TO authenticated;

-- ─── permisos ─────────────────────────────────────────────────────────────

ALTER TABLE public.organizaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grupos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grupo_invitaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grupo_miembros ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grupo_mensajes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grupo_materiales ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.organizaciones, public.grupos, public.grupo_invitaciones,
  public.grupo_miembros, public.grupo_mensajes, public.grupo_materiales FROM anon, authenticated;

GRANT SELECT ON public.organizaciones, public.grupos, public.grupo_miembros,
  public.grupo_mensajes, public.grupo_materiales TO authenticated;
GRANT INSERT (grupo_id, autor_id, contenido) ON public.grupo_mensajes TO authenticated;
GRANT INSERT (grupo_id, autor_id, titulo, url, archivo_path, archivo_nombre) ON public.grupo_materiales TO authenticated;

DO $$
BEGIN
  -- El nombre de una organización es público para quien tiene cuenta.
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organizaciones' AND policyname = 'organizaciones_select') THEN
    CREATE POLICY organizaciones_select ON public.organizaciones FOR SELECT TO authenticated USING (true);
  END IF;

  -- Los abiertos los ve cualquiera; los de invitación, solo quien está dentro.
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'grupos' AND policyname = 'grupos_select') THEN
    CREATE POLICY grupos_select ON public.grupos FOR SELECT TO authenticated
      USING (
        organizacion_id = (SELECT auth.uid())
        OR (archivado_en IS NULL AND (abierto OR es_miembro_grupo(id)))
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'grupo_miembros' AND policyname = 'grupo_miembros_select') THEN
    CREATE POLICY grupo_miembros_select ON public.grupo_miembros FOR SELECT TO authenticated
      USING (es_miembro_grupo(grupo_id) OR es_dueno_grupo(grupo_id));
  END IF;

  -- La organización lo ve todo, también lo oculto. Los miembros, lo no oculto
  -- y nada de alguien con quien haya un bloqueo.
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'grupo_mensajes' AND policyname = 'grupo_mensajes_select') THEN
    CREATE POLICY grupo_mensajes_select ON public.grupo_mensajes FOR SELECT TO authenticated
      USING (
        es_dueno_grupo(grupo_id)
        OR (es_miembro_grupo(grupo_id) AND oculto_en IS NULL AND NOT bloqueo_con(autor_id))
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'grupo_mensajes' AND policyname = 'grupo_mensajes_insert') THEN
    CREATE POLICY grupo_mensajes_insert ON public.grupo_mensajes FOR INSERT TO authenticated
      WITH CHECK (autor_id = (SELECT auth.uid()) AND es_miembro_grupo(grupo_id));
  END IF;

  -- Lo pendiente solo lo ven quien lo subió y la organización.
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'grupo_materiales' AND policyname = 'grupo_materiales_select') THEN
    CREATE POLICY grupo_materiales_select ON public.grupo_materiales FOR SELECT TO authenticated
      USING (
        es_dueno_grupo(grupo_id)
        OR (es_miembro_grupo(grupo_id) AND (estado = 'publicado' OR autor_id = (SELECT auth.uid())))
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'grupo_materiales' AND policyname = 'grupo_materiales_insert') THEN
    CREATE POLICY grupo_materiales_insert ON public.grupo_materiales FOR INSERT TO authenticated
      WITH CHECK (autor_id = (SELECT auth.uid()) AND es_miembro_grupo(grupo_id));
  END IF;
END
$$;

-- ─── disparadores ─────────────────────────────────────────────────────────

-- Freno al spam (30 mensajes por hora y grupo) y nada en un grupo archivado.
CREATE OR REPLACE FUNCTION public.grupo_mensajes_antes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM grupos WHERE id = NEW.grupo_id AND archivado_en IS NOT NULL) THEN
    RAISE EXCEPTION 'Este grupo está cerrado.';
  END IF;
  IF (
    SELECT count(*) FROM grupo_mensajes m
     WHERE m.grupo_id = NEW.grupo_id AND m.autor_id = NEW.autor_id
       AND m.creado_en > now() - interval '1 hour'
  ) >= 30 THEN
    RAISE EXCEPTION 'Demasiados mensajes seguidos. Prueba dentro de un rato.';
  END IF;
  NEW.oculto_en := NULL;
  RETURN NEW;
END;
$$;

-- El material de la organización sale publicado; el de los demás, pendiente.
CREATE OR REPLACE FUNCTION public.grupo_materiales_antes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM grupos WHERE id = NEW.grupo_id AND organizacion_id = NEW.autor_id) THEN
    NEW.estado := 'publicado';
    NEW.revisado_en := now();
  ELSE
    NEW.estado := 'pendiente';
    NEW.revisado_en := NULL;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.grupo_mensajes_antes() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.grupo_materiales_antes() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'grupo_mensajes_freno' AND NOT tgisinternal) THEN
    CREATE TRIGGER grupo_mensajes_freno BEFORE INSERT ON public.grupo_mensajes
      FOR EACH ROW EXECUTE FUNCTION public.grupo_mensajes_antes();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'grupo_materiales_estado' AND NOT tgisinternal) THEN
    CREATE TRIGGER grupo_materiales_estado BEFORE INSERT ON public.grupo_materiales
      FOR EACH ROW EXECUTE FUNCTION public.grupo_materiales_antes();
  END IF;
END
$$;

-- ─── lo que hace la organización ──────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.crear_grupo(p_hashtag uuid, p_nombre text, p_descripcion text, p_abierto boolean)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_id uuid;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM organizaciones WHERE profile_id = v_uid) THEN
    RAISE EXCEPTION 'Solo una organización puede crear grupos';
  END IF;

  INSERT INTO grupos (organizacion_id, hashtag_id, nombre, descripcion, abierto)
  VALUES (v_uid, p_hashtag, btrim(p_nombre), nullif(btrim(coalesce(p_descripcion, '')), ''), coalesce(p_abierto, true))
  RETURNING id INTO v_id;

  INSERT INTO grupo_invitaciones (grupo_id) VALUES (v_id);
  -- La organización también es miembro: así lee, escribe y lleva su «sin leer»
  -- como cualquiera.
  INSERT INTO grupo_miembros (grupo_id, profile_id, consentimiento_en) VALUES (v_id, v_uid, now());

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.actualizar_grupo(p_grupo uuid, p_nombre text, p_descripcion text, p_abierto boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT es_dueno_grupo(p_grupo) THEN
    RAISE EXCEPTION 'No puedes cambiar este grupo';
  END IF;
  UPDATE grupos SET
    nombre = btrim(p_nombre),
    descripcion = nullif(btrim(coalesce(p_descripcion, '')), ''),
    abierto = coalesce(p_abierto, abierto)
  WHERE id = p_grupo;
END;
$$;

CREATE OR REPLACE FUNCTION public.codigo_invitacion_grupo(p_grupo uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT es_dueno_grupo(p_grupo) THEN
    RAISE EXCEPTION 'No puedes ver la invitación de este grupo';
  END IF;
  RETURN (SELECT codigo FROM grupo_invitaciones WHERE grupo_id = p_grupo);
END;
$$;

CREATE OR REPLACE FUNCTION public.expulsar_de_grupo(p_grupo uuid, p_perfil uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT es_dueno_grupo(p_grupo) THEN
    RAISE EXCEPTION 'No puedes sacar a nadie de este grupo';
  END IF;
  IF p_perfil = auth.uid() THEN
    RAISE EXCEPTION 'No puedes sacarte a ti';
  END IF;
  UPDATE grupo_miembros SET expulsado_en = now()
   WHERE grupo_id = p_grupo AND profile_id = p_perfil AND expulsado_en IS NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.ocultar_mensaje_grupo(p_mensaje bigint, p_ocultar boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_grupo uuid;
BEGIN
  SELECT grupo_id INTO v_grupo FROM grupo_mensajes WHERE id = p_mensaje;
  IF v_grupo IS NULL OR NOT es_dueno_grupo(v_grupo) THEN
    RAISE EXCEPTION 'No puedes moderar este mensaje';
  END IF;
  UPDATE grupo_mensajes SET oculto_en = CASE WHEN p_ocultar THEN now() ELSE NULL END WHERE id = p_mensaje;
END;
$$;

-- Publica lo pendiente o lo retira. Devuelve la ruta del archivo (si lo hay)
-- para que el servidor lo borre del almacenamiento al retirarlo.
CREATE OR REPLACE FUNCTION public.revisar_material_grupo(p_material uuid, p_publicar boolean)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_grupo uuid;
  v_path text;
BEGIN
  SELECT grupo_id, archivo_path INTO v_grupo, v_path FROM grupo_materiales WHERE id = p_material;
  IF v_grupo IS NULL OR NOT es_dueno_grupo(v_grupo) THEN
    RAISE EXCEPTION 'No puedes revisar este material';
  END IF;
  IF p_publicar THEN
    UPDATE grupo_materiales SET estado = 'publicado', revisado_en = now() WHERE id = p_material;
    RETURN NULL;
  END IF;
  DELETE FROM grupo_materiales WHERE id = p_material;
  RETURN v_path;
END;
$$;

-- Quien lo subió también puede retirarlo.
CREATE OR REPLACE FUNCTION public.borrar_material_grupo(p_material uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_grupo uuid;
  v_autor uuid;
  v_path text;
BEGIN
  SELECT grupo_id, autor_id, archivo_path INTO v_grupo, v_autor, v_path FROM grupo_materiales WHERE id = p_material;
  IF v_grupo IS NULL OR (v_autor IS DISTINCT FROM auth.uid() AND NOT es_dueno_grupo(v_grupo)) THEN
    RAISE EXCEPTION 'No puedes borrar este material';
  END IF;
  DELETE FROM grupo_materiales WHERE id = p_material;
  RETURN v_path;
END;
$$;

-- Reportes de mensajes de sus grupos, sin resolver.
CREATE OR REPLACE FUNCTION public.reportes_de_mi_grupo(p_grupo uuid)
RETURNS TABLE (id uuid, mensaje_id bigint, reason text, description text, created_at timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT es_dueno_grupo(p_grupo) THEN
    RAISE EXCEPTION 'No puedes ver los reportes de este grupo';
  END IF;
  RETURN QUERY
    SELECT r.id, r.grupo_mensaje_id, r.reason, r.description, r.created_at
      FROM reports r JOIN grupo_mensajes m ON m.id = r.grupo_mensaje_id
     WHERE m.grupo_id = p_grupo AND NOT r.resolved
     ORDER BY r.created_at DESC;
END;
$$;

-- ─── lo que hace cada persona ─────────────────────────────────────────────

-- Entrar: abierto, o con el código de la invitación. El consentimiento lo pide
-- la pantalla antes de llamar a esto; aquí se apunta cuándo.
CREATE OR REPLACE FUNCTION public.unirse_a_grupo(p_grupo uuid, p_codigo text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_grupo grupos%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM profiles WHERE id = v_uid AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;

  SELECT * INTO v_grupo FROM grupos WHERE id = p_grupo;
  IF v_grupo.id IS NULL OR v_grupo.archivado_en IS NOT NULL THEN
    RAISE EXCEPTION 'Este grupo no existe';
  END IF;

  IF NOT v_grupo.abierto AND NOT EXISTS (
    SELECT 1 FROM grupo_invitaciones WHERE grupo_id = p_grupo AND codigo = p_codigo
  ) THEN
    RAISE EXCEPTION 'Este grupo es solo con invitación';
  END IF;

  IF EXISTS (SELECT 1 FROM grupo_miembros WHERE grupo_id = p_grupo AND profile_id = v_uid AND expulsado_en IS NOT NULL) THEN
    RAISE EXCEPTION 'No puedes volver a este grupo';
  END IF;

  INSERT INTO grupo_miembros (grupo_id, profile_id, consentimiento_en)
  VALUES (p_grupo, v_uid, now())
  ON CONFLICT (grupo_id, profile_id) DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.salir_de_grupo(p_grupo uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF es_dueno_grupo(p_grupo) THEN
    RAISE EXCEPTION 'La organización no puede salir de su propio grupo';
  END IF;
  DELETE FROM grupo_miembros WHERE grupo_id = p_grupo AND profile_id = auth.uid() AND expulsado_en IS NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.marcar_grupo_leido(p_grupo uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  UPDATE grupo_miembros SET leido_hasta = now()
   WHERE grupo_id = p_grupo AND profile_id = auth.uid() AND expulsado_en IS NULL;
$$;

CREATE OR REPLACE FUNCTION public.reportar_mensaje_grupo(p_mensaje bigint, p_motivo text, p_descripcion text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_grupo uuid;
  v_autor uuid;
BEGIN
  SELECT grupo_id, autor_id INTO v_grupo, v_autor FROM grupo_mensajes WHERE id = p_mensaje;
  IF v_grupo IS NULL OR NOT es_miembro_grupo(v_grupo) THEN
    RAISE EXCEPTION 'No puedes reportar este mensaje';
  END IF;
  -- El disparador de `reports` avisa por correo a moderación.
  INSERT INTO reports (reporter_id, reported_id, grupo_mensaje_id, reason, description)
  VALUES (auth.uid(), v_autor, p_mensaje, left(btrim(p_motivo), 100), nullif(left(btrim(coalesce(p_descripcion, '')), 500), ''));
END;
$$;

-- Lo que enseñan /dashboard/grupos y Chats: los grupos que puedes ver, con su
-- tema, su organización, cuánta gente hay y si tienes algo sin leer.
CREATE OR REPLACE FUNCTION public.grupos_visibles()
RETURNS TABLE (
  id uuid,
  nombre text,
  descripcion text,
  abierto boolean,
  hashtag_id uuid,
  tema text,
  organizacion text,
  miembros bigint,
  soy_miembro boolean,
  soy_dueno boolean,
  sin_leer boolean,
  ultimo_mensaje_en timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT
    g.id, g.nombre, g.descripcion, g.abierto, g.hashtag_id, h.label, o.nombre,
    (SELECT count(*) FROM grupo_miembros x WHERE x.grupo_id = g.id AND x.expulsado_en IS NULL),
    yo.profile_id IS NOT NULL,
    g.organizacion_id = auth.uid(),
    yo.profile_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM grupo_mensajes m
       WHERE m.grupo_id = g.id AND m.autor_id <> auth.uid() AND m.oculto_en IS NULL
         AND m.creado_en > yo.leido_hasta
    ),
    (SELECT max(m.creado_en) FROM grupo_mensajes m WHERE m.grupo_id = g.id AND m.oculto_en IS NULL)
  FROM grupos g
  JOIN hashtags h ON h.id = g.hashtag_id
  JOIN organizaciones o ON o.profile_id = g.organizacion_id
  LEFT JOIN grupo_miembros yo
    ON yo.grupo_id = g.id AND yo.profile_id = auth.uid() AND yo.expulsado_en IS NULL
  WHERE auth.uid() IS NOT NULL
    AND g.archivado_en IS NULL
    AND (g.abierto OR yo.profile_id IS NOT NULL)
    AND NOT EXISTS (
      SELECT 1 FROM grupo_miembros fuera
       WHERE fuera.grupo_id = g.id AND fuera.profile_id = auth.uid() AND fuera.expulsado_en IS NOT NULL
    )
$$;

-- La ficha de un grupo para quien aún no está dentro: con el código de la
-- invitación sirve también para los grupos cerrados. Nada de miembros ni
-- mensajes: solo lo que hace falta para decidir si entrar.
CREATE OR REPLACE FUNCTION public.ficha_grupo(p_grupo uuid, p_codigo text DEFAULT NULL)
RETURNS TABLE (
  id uuid,
  nombre text,
  descripcion text,
  abierto boolean,
  tema text,
  organizacion text,
  miembros bigint,
  invitacion_valida boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT
    g.id, g.nombre, g.descripcion, g.abierto, h.label, o.nombre,
    (SELECT count(*) FROM grupo_miembros x WHERE x.grupo_id = g.id AND x.expulsado_en IS NULL),
    EXISTS (SELECT 1 FROM grupo_invitaciones i WHERE i.grupo_id = g.id AND i.codigo = p_codigo)
  FROM grupos g
  JOIN hashtags h ON h.id = g.hashtag_id
  JOIN organizaciones o ON o.profile_id = g.organizacion_id
  WHERE auth.uid() IS NOT NULL
    AND g.id = p_grupo
    AND g.archivado_en IS NULL
    AND (g.abierto OR EXISTS (SELECT 1 FROM grupo_invitaciones i WHERE i.grupo_id = g.id AND i.codigo = p_codigo))
$$;

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'crear_grupo(uuid, text, text, boolean)',
    'actualizar_grupo(uuid, text, text, boolean)',
    'codigo_invitacion_grupo(uuid)',
    'expulsar_de_grupo(uuid, uuid)',
    'ocultar_mensaje_grupo(bigint, boolean)',
    'revisar_material_grupo(uuid, boolean)',
    'borrar_material_grupo(uuid)',
    'reportes_de_mi_grupo(uuid)',
    'unirse_a_grupo(uuid, text)',
    'salir_de_grupo(uuid)',
    'marcar_grupo_leido(uuid)',
    'reportar_mensaje_grupo(bigint, text, text)',
    'grupos_visibles()',
    'ficha_grupo(uuid, text)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END
$$;

-- ─── en vivo ──────────────────────────────────────────────────────────────
-- Realtime respeta la política de lectura: cada cual recibe lo que puede ver.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
     WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'grupo_mensajes'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.grupo_mensajes;
  END IF;
END
$$;

-- ─── almacenamiento privado para el material ──────────────────────────────
-- Sin políticas sobre storage.objects: nadie lo toca con su sesión. El
-- servidor sube y firma enlaces con la clave de servicio tras comprobar.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('grupos', 'grupos', false, 4194304, ARRAY['application/pdf', 'image/png', 'image/jpeg'])
ON CONFLICT (id) DO NOTHING;

-- ─── el globo de «sin leer» cuenta también los grupos ─────────────────────
-- La función de 20261108 más un punto por cada grupo con algo nuevo.

CREATE OR REPLACE FUNCTION public.get_unread_count(user_uuid uuid)
RETURNS bigint
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT
    (SELECT COUNT(DISTINCT m.connection_id)
       FROM messages m
       JOIN connections c ON c.id = m.connection_id
      WHERE
        -- Solo por uno mismo. Sin esto, la función contesta por cualquiera.
        user_uuid = auth.uid()
        -- Lo que no se puede contestar no está "sin leer".
        AND c.status <> 'rejected'
        AND m.sender_id <> user_uuid
        AND NOT EXISTS (
          SELECT 1 FROM blocks b
           WHERE (b.blocker_id = user_uuid AND b.blocked_id = m.sender_id)
              OR (b.blocker_id = m.sender_id AND b.blocked_id = user_uuid)
        )
        AND (
          (c.seeker_id = user_uuid
            AND (c.seeker_last_read_at IS NULL OR m.created_at > c.seeker_last_read_at))
          OR
          (c.volunteer_id = user_uuid
            AND (c.volunteer_last_read_at IS NULL OR m.created_at > c.volunteer_last_read_at))
        ))::bigint
    + (CASE WHEN user_uuid = auth.uid() AND EXISTS (
         SELECT 1 FROM mensajes_equipo e
          WHERE e.usuario_id = user_uuid AND e.del_equipo AND e.leido_en IS NULL
       ) THEN 1 ELSE 0 END)::bigint
    + (SELECT count(*) FROM grupo_miembros gm
        JOIN grupos g ON g.id = gm.grupo_id
       WHERE user_uuid = auth.uid()
         AND gm.profile_id = user_uuid
         AND gm.expulsado_en IS NULL
         AND g.archivado_en IS NULL
         AND EXISTS (
           SELECT 1 FROM grupo_mensajes x
            WHERE x.grupo_id = gm.grupo_id AND x.autor_id <> user_uuid
              AND x.oculto_en IS NULL AND x.creado_en > gm.leido_hasta
              AND NOT EXISTS (
                SELECT 1 FROM blocks b
                 WHERE (b.blocker_id = user_uuid AND b.blocked_id = x.autor_id)
                    OR (b.blocker_id = x.autor_id AND b.blocked_id = user_uuid)
              )
         ))::bigint
$function$;

-- ─── la baja ──────────────────────────────────────────────────────────────
-- La ficha se conserva como lápida, así que los ON DELETE no saltan: hay que
-- hacerlo a mano (tests/baja-datos.test.ts lo vigila). Los mensajes en grupos
-- se borran; el material ya publicado se queda, sin autor (como las guías); el
-- pendiente se borra. Si es una organización, sus grupos se cierran.

CREATE OR REPLACE FUNCTION public.eliminar_mi_cuenta()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;

  -- Lo que es solo suyo se va entero. Las publicaciones arrastran sus
  -- reacciones y sus etiquetas por sus propias claves ajenas.
  DELETE FROM posts WHERE author_id = v_uid;
  DELETE FROM post_reactions WHERE profile_id = v_uid;
  DELETE FROM profile_hashtags WHERE profile_id = v_uid;
  DELETE FROM blocks WHERE blocker_id = v_uid OR blocked_id = v_uid;
  DELETE FROM rate_limits WHERE user_id = v_uid;
  DELETE FROM digest_tokens WHERE profile_id = v_uid;
  DELETE FROM avisos_tema WHERE profile_id = v_uid;
  DELETE FROM push_suscripciones WHERE profile_id = v_uid;
  DELETE FROM mensajes_equipo WHERE usuario_id = v_uid;
  DELETE FROM grupo_mensajes WHERE autor_id = v_uid;
  DELETE FROM grupo_miembros WHERE profile_id = v_uid;
  DELETE FROM grupo_materiales WHERE autor_id = v_uid AND estado = 'pendiente';
  UPDATE grupos SET archivado_en = now() WHERE organizacion_id = v_uid AND archivado_en IS NULL;

  -- Lo que se queda pero deja de ser suyo. La ficha sobrevive, así que estas
  -- claves ajenas no se anulan solas: hay que hacerlo a mano.
  UPDATE guia_respuestas SET autor_id = NULL WHERE autor_id = v_uid;
  UPDATE grupo_materiales SET autor_id = NULL WHERE autor_id = v_uid;
  -- Antes que los ids: la conversación a la que apunta un reporte lleva a la
  -- lápida por `connections`, y es justo lo que se quiere cortar.
  UPDATE reports SET connection_id = NULL
   WHERE reporter_id = v_uid OR reported_id = v_uid;
  UPDATE reports SET reporter_id = NULL WHERE reporter_id = v_uid;
  UPDATE reports SET reported_id = NULL WHERE reported_id = v_uid;
  UPDATE feedback SET profile_id = NULL WHERE profile_id = v_uid;
  UPDATE hashtag_suggestions SET profile_id = NULL WHERE profile_id = v_uid;

  -- Queda el alias y el rol, que es lo que la otra persona necesita para
  -- reconocer con quién hablaba. Todo lo demás se vacía.
  UPDATE profiles SET
    deleted_at = now(),
    is_active = false,
    digest_enabled = false,
    email_notifications_enabled = false,
    bio = NULL,
    city = NULL,
    stage = NULL,
    support_modes = '{}'
  WHERE id = v_uid;

  -- El acceso sí se va: sin esto podría volver a entrar.
  DELETE FROM auth.users WHERE id = v_uid;
END;
$$;
