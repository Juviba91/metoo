-- Asociaciones: alta propia, equipo y ficha pública (fase 1).
--
-- Hasta ahora una organización era una cuenta normal que el admin marcaba a
-- mano. Ahora la asociación se da de alta sola, por un camino aparte del de
-- quien busca o acompaña (nombre, CIF, web, contacto, temas), y queda
-- PENDIENTE hasta que el admin la aprueba. Mientras tanto no puede crear nada.
--
-- Una vez aprobada:
--   · tiene ficha pública en /asociaciones/<slug> (se lee sin sesión, por la
--     vista `asociaciones_publicas`);
--   · invita a su equipo con un enlace. Cada persona del equipo usa su cuenta
--     de siempre y en los grupos de la asociación sale con su insignia; lleva
--     esos grupos igual que la cuenta de la asociación (`es_dueno_grupo`).
--
-- La cuenta de la asociación sigue siendo aparte: no sale como voluntaria ni
-- como quien busca (`is_active = false`, sin temas en `profile_hashtags`). Sus
-- temas van en `organizacion_temas`.
--
-- Se puede ejecutar más de una vez sin efecto.

-- ─── tablas ───────────────────────────────────────────────────────────────

ALTER TABLE public.organizaciones
  ADD COLUMN IF NOT EXISTS estado text NOT NULL DEFAULT 'aprobada'
    CHECK (estado IN ('pendiente', 'aprobada', 'rechazada', 'baja')),
  ADD COLUMN IF NOT EXISTS slug text UNIQUE CHECK (slug IS NULL OR slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  ADD COLUMN IF NOT EXISTS nombre_legal text CHECK (nombre_legal IS NULL OR char_length(nombre_legal) BETWEEN 2 AND 200),
  ADD COLUMN IF NOT EXISTS cif text CHECK (cif IS NULL OR cif ~ '^[A-Z][0-9]{7}[0-9A-J]$'),
  ADD COLUMN IF NOT EXISTS web text CHECK (web IS NULL OR web ~ '^https?://'),
  ADD COLUMN IF NOT EXISTS email_contacto text CHECK (email_contacto IS NULL OR email_contacto ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  ADD COLUMN IF NOT EXISTS descripcion text CHECK (descripcion IS NULL OR char_length(descripcion) <= 600),
  ADD COLUMN IF NOT EXISTS solicitada_en timestamptz NOT NULL DEFAULT now();

-- Las que ya estaban (marcadas a mano) quedan aprobadas; las nuevas empiezan
-- pendientes. `verificada_en` pasa a ser cuándo se aprobó, y vacío si no.
ALTER TABLE public.organizaciones ALTER COLUMN estado SET DEFAULT 'pendiente';
ALTER TABLE public.organizaciones ALTER COLUMN verificada_en DROP NOT NULL;
ALTER TABLE public.organizaciones ALTER COLUMN verificada_en DROP DEFAULT;

CREATE TABLE IF NOT EXISTS public.organizacion_temas (
  organizacion_id uuid NOT NULL REFERENCES public.organizaciones(profile_id) ON DELETE CASCADE,
  hashtag_id uuid NOT NULL REFERENCES public.hashtags(id) ON DELETE CASCADE,
  PRIMARY KEY (organizacion_id, hashtag_id)
);

CREATE TABLE IF NOT EXISTS public.organizacion_equipo (
  organizacion_id uuid NOT NULL REFERENCES public.organizaciones(profile_id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  -- Cuándo aceptó salir con la insignia y llevar los grupos de la asociación.
  unido_en timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacion_id, profile_id)
);
CREATE INDEX IF NOT EXISTS organizacion_equipo_perfil ON public.organizacion_equipo (profile_id);

-- El código del enlace de equipo, aparte por lo mismo que `grupo_invitaciones`:
-- como columna, cualquiera con SELECT sobre la tabla lo leería. Sin políticas.
CREATE TABLE IF NOT EXISTS public.organizacion_invitaciones (
  organizacion_id uuid PRIMARY KEY REFERENCES public.organizaciones(profile_id) ON DELETE CASCADE,
  codigo text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text, '-', ''),
  creado_en timestamptz NOT NULL DEFAULT now()
);

-- ─── quién es quién ───────────────────────────────────────────────────────

-- La cuenta de la asociación o alguien de su equipo.
CREATE OR REPLACE FUNCTION public.es_de_organizacion(p_org uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT p_org = auth.uid()
      OR EXISTS (SELECT 1 FROM organizacion_equipo WHERE organizacion_id = p_org AND profile_id = auth.uid())
$$;

-- Quien lleva el grupo: la asociación y, ahora, también su equipo. Todas las
-- políticas y funciones de moderación de 20261202 pasan por aquí.
CREATE OR REPLACE FUNCTION public.es_dueno_grupo(p_grupo uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM grupos g
     WHERE g.id = p_grupo
       AND (g.organizacion_id = auth.uid()
            OR EXISTS (SELECT 1 FROM organizacion_equipo e
                        WHERE e.organizacion_id = g.organizacion_id AND e.profile_id = auth.uid()))
  )
$$;

REVOKE ALL ON FUNCTION public.es_de_organizacion(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.es_de_organizacion(uuid) TO authenticated;

-- ─── permisos ─────────────────────────────────────────────────────────────

ALTER TABLE public.organizacion_temas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizacion_equipo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizacion_invitaciones ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.organizacion_temas, public.organizacion_equipo, public.organizacion_invitaciones FROM anon, authenticated;
GRANT SELECT ON public.organizacion_temas, public.organizacion_equipo TO authenticated;

DO $$
BEGIN
  -- Antes cualquiera con sesión leía todas. Ahora una pendiente o rechazada
  -- (con su CIF y su correo) solo la ve ella misma y su equipo.
  DROP POLICY IF EXISTS organizaciones_select ON public.organizaciones;
  CREATE POLICY organizaciones_select ON public.organizaciones FOR SELECT TO authenticated
    USING (estado = 'aprobada' OR es_de_organizacion(profile_id));

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organizacion_temas' AND policyname = 'organizacion_temas_select') THEN
    CREATE POLICY organizacion_temas_select ON public.organizacion_temas FOR SELECT TO authenticated
      USING (es_de_organizacion(organizacion_id)
             OR EXISTS (SELECT 1 FROM organizaciones o WHERE o.profile_id = organizacion_id AND o.estado = 'aprobada'));
  END IF;

  -- Quién es del equipo lo ve el propio equipo y quien está en uno de sus
  -- grupos (es lo que pinta la insignia). Nadie más.
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organizacion_equipo' AND policyname = 'organizacion_equipo_select') THEN
    CREATE POLICY organizacion_equipo_select ON public.organizacion_equipo FOR SELECT TO authenticated
      USING (es_de_organizacion(organizacion_id)
             OR EXISTS (SELECT 1 FROM grupos g WHERE g.organizacion_id = organizacion_equipo.organizacion_id AND es_miembro_grupo(g.id)));
  END IF;
END
$$;

-- ─── el material del equipo sale publicado, como el de la asociación ──────

CREATE OR REPLACE FUNCTION public.grupo_materiales_antes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM grupos g
     WHERE g.id = NEW.grupo_id
       AND (g.organizacion_id = NEW.autor_id
            OR EXISTS (SELECT 1 FROM organizacion_equipo e
                        WHERE e.organizacion_id = g.organizacion_id AND e.profile_id = NEW.autor_id))
  ) THEN
    NEW.estado := 'publicado';
    NEW.revisado_en := now();
  ELSE
    NEW.estado := 'pendiente';
    NEW.revisado_en := NULL;
  END IF;
  RETURN NEW;
END;
$$;

-- ─── el alta ──────────────────────────────────────────────────────────────

-- La asociación se da de alta con una cuenta nueva (un correo que no tenga ya
-- perfil). Crea su ficha de cuenta, apartada de las listas, y la solicitud.
-- El slug lo propone la app; aquí se asegura que no se repite. Avisa al admin.
CREATE OR REPLACE FUNCTION public.solicitar_alta_asociacion(
  p_nombre text,
  p_nombre_legal text,
  p_cif text,
  p_web text,
  p_email text,
  p_descripcion text,
  p_temas uuid[],
  p_slug text,
  p_version text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_slug text := p_slug;
  v_n int := 1;
  v_destino text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;
  IF EXISTS (SELECT 1 FROM profiles WHERE id = v_uid) THEN
    RAISE EXCEPTION 'Esta cuenta ya tiene perfil';
  END IF;
  IF p_slug IS NULL OR p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR p_slug = 'alta' THEN
    RAISE EXCEPTION 'Nombre no válido';
  END IF;
  IF coalesce(array_length(p_temas, 1), 0) NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'Elige entre 1 y 5 temas';
  END IF;

  WHILE EXISTS (SELECT 1 FROM organizaciones WHERE slug = v_slug) LOOP
    v_n := v_n + 1;
    v_slug := p_slug || '-' || v_n;
  END LOOP;

  -- La ficha de cuenta: lo justo para entrar en la app, fuera de las listas y
  -- sin resumen semanal. El consentimiento es el de los textos legales que
  -- acepta quien la da de alta.
  INSERT INTO profiles (
    id, alias, role, is_active, digest_enabled,
    consentimiento_en, consentimiento_version,
    consentimiento_salud_en, consentimiento_salud_version, edad_comprobada_en
  ) VALUES (
    v_uid, btrim(p_nombre), 'volunteer', false, false,
    now(), p_version, now(), p_version, now()
  );

  INSERT INTO organizaciones (profile_id, nombre, nombre_legal, cif, web, email_contacto, descripcion, slug, estado, solicitada_en)
  VALUES (
    v_uid, btrim(p_nombre), btrim(p_nombre_legal), upper(btrim(p_cif)),
    nullif(btrim(coalesce(p_web, '')), ''), lower(btrim(p_email)),
    nullif(btrim(coalesce(p_descripcion, '')), ''), v_slug, 'pendiente', now()
  );

  INSERT INTO organizacion_temas (organizacion_id, hashtag_id)
  SELECT v_uid, t FROM unnest(p_temas) AS t
  ON CONFLICT DO NOTHING;

  INSERT INTO organizacion_invitaciones (organizacion_id) VALUES (v_uid)
  ON CONFLICT DO NOTHING;

  SELECT decrypted_secret INTO v_destino FROM vault.decrypted_secrets WHERE name = 'moderacion_email';
  PERFORM encolar_correo_a(
    coalesce(v_destino, 'juan@bay-apps.com'),
    'Asociación pendiente de aprobar en metoo',
    '<p><strong>' || replace(replace(btrim(p_nombre), '<', '&lt;'), '>', '&gt;') || '</strong> ('
      || replace(replace(upper(btrim(p_cif)), '<', '&lt;'), '>', '&gt;')
      || ') ha pedido darse de alta como asociación.</p>'
      || '<p><a href="https://www.metoonetwork.xyz/admin">Revisarla en el panel →</a></p>'
  );

  RETURN v_slug;
END;
$$;

-- Lo que la asociación puede cambiar de su ficha. El nombre y el CIF no: los
-- comprobó el admin al aprobarla, y cambiarlos después sería la forma de
-- hacerse pasar por otra.
CREATE OR REPLACE FUNCTION public.actualizar_asociacion(
  p_web text,
  p_email text,
  p_descripcion text,
  p_temas uuid[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM organizaciones WHERE profile_id = v_uid AND estado IN ('pendiente', 'aprobada')) THEN
    RAISE EXCEPTION 'Solo la cuenta de la asociación puede cambiar su ficha';
  END IF;
  IF coalesce(array_length(p_temas, 1), 0) NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'Elige entre 1 y 5 temas';
  END IF;

  UPDATE organizaciones SET
    web = nullif(btrim(coalesce(p_web, '')), ''),
    email_contacto = lower(btrim(p_email)),
    descripcion = nullif(btrim(coalesce(p_descripcion, '')), '')
  WHERE profile_id = v_uid;

  DELETE FROM organizacion_temas WHERE organizacion_id = v_uid AND hashtag_id <> ALL (p_temas);
  INSERT INTO organizacion_temas (organizacion_id, hashtag_id)
  SELECT v_uid, t FROM unnest(p_temas) AS t
  ON CONFLICT DO NOTHING;
END;
$$;

-- Aprobar o rechazar. Solo desde el panel de admin (clave de servicio). Avisa
-- a la asociación por correo.
CREATE OR REPLACE FUNCTION public.revisar_asociacion(p_org uuid, p_aprobar boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_nombre text;
BEGIN
  UPDATE organizaciones SET
    estado = CASE WHEN p_aprobar THEN 'aprobada' ELSE 'rechazada' END,
    verificada_en = CASE WHEN p_aprobar THEN now() ELSE NULL END
  WHERE profile_id = p_org AND estado <> 'baja'
  RETURNING nombre INTO v_nombre;

  IF v_nombre IS NULL THEN
    RAISE EXCEPTION 'No existe esa asociación';
  END IF;

  -- Una asociación retirada deja de llevar sus grupos: se cierran.
  IF NOT p_aprobar THEN
    UPDATE grupos SET archivado_en = now() WHERE organizacion_id = p_org AND archivado_en IS NULL;
  END IF;

  PERFORM encolar_correo(
    p_org,
    CASE WHEN p_aprobar THEN 'Tu asociación ya está en metoo' ELSE 'Sobre el alta de tu asociación en metoo' END,
    CASE WHEN p_aprobar THEN
      '<p>Hola,</p><p>Hemos revisado los datos de <strong>' || replace(replace(v_nombre, '<', '&lt;'), '>', '&gt;')
        || '</strong> y ya está aprobada. Desde ahora puedes crear grupos, invitar a tu equipo y tenéis ficha pública.</p>'
        || '<p><a href="https://www.metoonetwork.xyz/dashboard/asociacion">Ir al panel de la asociación →</a></p>'
    ELSE
      '<p>Hola,</p><p>No hemos podido aprobar el alta de <strong>' || replace(replace(v_nombre, '<', '&lt;'), '>', '&gt;')
        || '</strong>. Si crees que es un error, contesta a este correo y lo vemos.</p>'
    END,
    false
  );
END;
$$;

-- ─── el equipo ────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.codigo_equipo(p_renovar boolean DEFAULT false)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM organizaciones WHERE profile_id = v_uid AND estado = 'aprobada') THEN
    RAISE EXCEPTION 'Solo una asociación aprobada puede invitar a su equipo';
  END IF;
  IF p_renovar THEN
    DELETE FROM organizacion_invitaciones WHERE organizacion_id = v_uid;
  END IF;
  INSERT INTO organizacion_invitaciones (organizacion_id) VALUES (v_uid) ON CONFLICT DO NOTHING;
  RETURN (SELECT codigo FROM organizacion_invitaciones WHERE organizacion_id = v_uid);
END;
$$;

-- Para la pantalla de «Unirte al equipo de …»: de quién es el código.
CREATE OR REPLACE FUNCTION public.ficha_equipo(p_codigo text)
RETURNS TABLE (organizacion_id uuid, nombre text, slug text, ya_dentro boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT o.profile_id, o.nombre, o.slug,
         EXISTS (SELECT 1 FROM organizacion_equipo e WHERE e.organizacion_id = o.profile_id AND e.profile_id = auth.uid())
    FROM organizacion_invitaciones i
    JOIN organizaciones o ON o.profile_id = i.organizacion_id
   WHERE auth.uid() IS NOT NULL AND i.codigo = p_codigo AND o.estado = 'aprobada'
$$;

-- Entrar en el equipo: queda dentro de todos los grupos abiertos de la
-- asociación (así lee, escribe y lleva su «sin leer» como cualquiera). Si la
-- habían sacado de uno como miembro, vuelve: ahora lo lleva.
CREATE OR REPLACE FUNCTION public.unirse_a_equipo(p_codigo text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_org uuid;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM profiles WHERE id = v_uid AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;
  IF EXISTS (SELECT 1 FROM organizaciones WHERE profile_id = v_uid) THEN
    RAISE EXCEPTION 'La cuenta de una asociación no puede ser del equipo de otra';
  END IF;

  SELECT i.organizacion_id INTO v_org
    FROM organizacion_invitaciones i
    JOIN organizaciones o ON o.profile_id = i.organizacion_id
   WHERE i.codigo = p_codigo AND o.estado = 'aprobada';
  IF v_org IS NULL THEN
    RAISE EXCEPTION 'Este enlace ya no vale';
  END IF;

  INSERT INTO organizacion_equipo (organizacion_id, profile_id) VALUES (v_org, v_uid)
  ON CONFLICT DO NOTHING;

  INSERT INTO grupo_miembros (grupo_id, profile_id, consentimiento_en)
  SELECT g.id, v_uid, now() FROM grupos g WHERE g.organizacion_id = v_org AND g.archivado_en IS NULL
  ON CONFLICT (grupo_id, profile_id) DO UPDATE SET expulsado_en = NULL;

  RETURN v_org;
END;
$$;

-- Salir del equipo (una misma) o sacar a alguien (la cuenta de la asociación).
-- Deja de estar en sus grupos; lo que escribió se queda.
CREATE OR REPLACE FUNCTION public.quitar_del_equipo(p_org uuid, p_perfil uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL OR (auth.uid() <> p_org AND auth.uid() <> p_perfil) THEN
    RAISE EXCEPTION 'No puedes sacar a nadie de este equipo';
  END IF;
  DELETE FROM organizacion_equipo WHERE organizacion_id = p_org AND profile_id = p_perfil;
  DELETE FROM grupo_miembros gm USING grupos g
   WHERE g.id = gm.grupo_id AND g.organizacion_id = p_org AND gm.profile_id = p_perfil;
END;
$$;

-- ─── los grupos, con el equipo ────────────────────────────────────────────

-- Crear: la asociación o alguien de su equipo, y solo si está aprobada. Entra
-- todo el equipo como miembro.
DROP FUNCTION IF EXISTS public.crear_grupo(uuid, text, text, boolean);
CREATE OR REPLACE FUNCTION public.crear_grupo(p_organizacion uuid, p_hashtag uuid, p_nombre text, p_descripcion text, p_abierto boolean)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT es_de_organizacion(p_organizacion)
     OR NOT EXISTS (SELECT 1 FROM organizaciones WHERE profile_id = p_organizacion AND estado = 'aprobada') THEN
    RAISE EXCEPTION 'Solo una asociación aprobada puede crear grupos';
  END IF;

  INSERT INTO grupos (organizacion_id, hashtag_id, nombre, descripcion, abierto)
  VALUES (p_organizacion, p_hashtag, btrim(p_nombre), nullif(btrim(coalesce(p_descripcion, '')), ''), coalesce(p_abierto, true))
  RETURNING id INTO v_id;

  INSERT INTO grupo_invitaciones (grupo_id) VALUES (v_id);
  INSERT INTO grupo_miembros (grupo_id, profile_id, consentimiento_en)
  SELECT v_id, p, now() FROM (
    SELECT p_organizacion AS p
    UNION
    SELECT profile_id FROM organizacion_equipo WHERE organizacion_id = p_organizacion
  ) quien;

  RETURN v_id;
END;
$$;

-- Ni la asociación ni su equipo se sacan unos a otros de un grupo: para eso
-- está quitar a alguien del equipo.
CREATE OR REPLACE FUNCTION public.expulsar_de_grupo(p_grupo uuid, p_perfil uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_org uuid;
BEGIN
  IF NOT es_dueno_grupo(p_grupo) THEN
    RAISE EXCEPTION 'No puedes sacar a nadie de este grupo';
  END IF;
  SELECT organizacion_id INTO v_org FROM grupos WHERE id = p_grupo;
  IF p_perfil = v_org OR EXISTS (SELECT 1 FROM organizacion_equipo WHERE organizacion_id = v_org AND profile_id = p_perfil) THEN
    RAISE EXCEPTION 'No puedes sacar a quien lleva el grupo';
  END IF;
  UPDATE grupo_miembros SET expulsado_en = now()
   WHERE grupo_id = p_grupo AND profile_id = p_perfil AND expulsado_en IS NULL;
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
    RAISE EXCEPTION 'Quien lleva el grupo no puede salir de él';
  END IF;
  DELETE FROM grupo_miembros WHERE grupo_id = p_grupo AND profile_id = auth.uid() AND expulsado_en IS NULL;
END;
$$;

-- Igual que en 20261202, pero «soy_dueno» cuenta también al equipo.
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
    es_dueno_grupo(g.id),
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

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'solicitar_alta_asociacion(text, text, text, text, text, text, uuid[], text, text)',
    'actualizar_asociacion(text, text, text, uuid[])',
    'codigo_equipo(boolean)',
    'ficha_equipo(text)',
    'unirse_a_equipo(text)',
    'quitar_del_equipo(uuid, uuid)',
    'crear_grupo(uuid, uuid, text, text, boolean)',
    'expulsar_de_grupo(uuid, uuid)',
    'salir_de_grupo(uuid)',
    'grupos_visibles()'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END
$$;

-- Aprobar es cosa del admin: ni con sesión ni sin ella.
REVOKE ALL ON FUNCTION public.revisar_asociacion(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revisar_asociacion(uuid, boolean) TO service_role;

-- ─── la ficha pública ─────────────────────────────────────────────────────
-- Se lee sin sesión (es la página que la asociación enseña y que encuentra
-- Google). Solo las aprobadas, y solo los grupos abiertos: de los de
-- invitación no sale ni el nombre. De los grupos, cuánta gente hay, nada más.

CREATE OR REPLACE VIEW public.asociaciones_publicas AS
SELECT
  o.slug,
  o.nombre,
  o.nombre_legal,
  o.cif,
  o.web,
  o.email_contacto,
  o.descripcion,
  o.verificada_en,
  coalesce((
    SELECT json_agg(json_build_object('slug', h.slug, 'label', h.label) ORDER BY h.label)
      FROM organizacion_temas t JOIN hashtags h ON h.id = t.hashtag_id
     WHERE t.organizacion_id = o.profile_id
  ), '[]'::json) AS temas,
  coalesce((
    SELECT json_agg(json_build_object(
             'id', g.id, 'nombre', g.nombre, 'descripcion', g.descripcion, 'tema', h.label,
             'miembros', (SELECT count(*) FROM grupo_miembros x WHERE x.grupo_id = g.id AND x.expulsado_en IS NULL)
           ) ORDER BY g.creado_en)
      FROM grupos g JOIN hashtags h ON h.id = g.hashtag_id
     WHERE g.organizacion_id = o.profile_id AND g.abierto AND g.archivado_en IS NULL
  ), '[]'::json) AS grupos
FROM organizaciones o
WHERE o.estado = 'aprobada' AND o.slug IS NOT NULL;

REVOKE ALL ON public.asociaciones_publicas FROM anon, authenticated;
GRANT SELECT ON public.asociaciones_publicas TO anon, authenticated;

-- ─── la baja ──────────────────────────────────────────────────────────────
-- Lo de 20261202 más el equipo: quien se va sale de los equipos; si es la
-- cuenta de una asociación, queda de baja, sin equipo ni correo de contacto, y
-- sus grupos se cierran (el nombre se conserva para que los grupos cerrados
-- sigan diciendo de quién eran).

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
  DELETE FROM organizacion_equipo WHERE profile_id = v_uid;
  DELETE FROM organizacion_equipo WHERE organizacion_id = v_uid;
  DELETE FROM organizacion_invitaciones WHERE organizacion_id = v_uid;
  DELETE FROM organizacion_temas WHERE organizacion_id = v_uid;
  UPDATE organizaciones SET estado = 'baja', email_contacto = NULL, web = NULL, descripcion = NULL
   WHERE profile_id = v_uid;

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
