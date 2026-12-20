-- Asociaciones: logo, provincia y modalidad en su ficha, y seguirlas.
--
-- 1. Logo. Una asociación es una entidad pública: lleva su logo (el anonimato
--    es de las personas, no de las entidades). Bucket público `logos`, 1 MB,
--    PNG/JPEG/WebP. Sin políticas de escritura en storage: sube el servidor con
--    la clave de servicio tras comprobar que es la cuenta de la asociación, y la
--    URL se guarda con `poner_logo_asociacion`, que solo acepta una de su carpeta.
-- 2. Provincia y modalidad (presencial / online / ambas): de opción cerrada, para
--    filtrar el directorio. Es de la entidad, no de ninguna persona.
-- 3. Seguir a una asociación: para ver sus publicaciones en el Feed y que le
--    lleguen sus avisos. Quién sigue a quién solo lo ve cada persona de sí misma;
--    la asociación ve el número, nunca la lista.
--
-- Se puede ejecutar más de una vez sin efecto.

ALTER TABLE public.organizaciones
  ADD COLUMN IF NOT EXISTS logo_url text CHECK (logo_url IS NULL OR logo_url ~ '^https://'),
  ADD COLUMN IF NOT EXISTS provincia text CHECK (provincia IS NULL OR char_length(provincia) BETWEEN 2 AND 40),
  ADD COLUMN IF NOT EXISTS modalidad text CHECK (modalidad IS NULL OR modalidad IN ('presencial', 'online', 'ambas'));

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('logos', 'logos', true, 1048576, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- ─── la ficha: también provincia y modalidad ──────────────────────────────
-- Misma función con dos parámetros más, opcionales: lo que ya la llamaba con
-- cuatro sigue funcionando.

DROP FUNCTION IF EXISTS public.actualizar_asociacion(text, text, text, uuid[]);

CREATE OR REPLACE FUNCTION public.actualizar_asociacion(
  p_web text,
  p_email text,
  p_descripcion text,
  p_temas uuid[],
  p_provincia text DEFAULT NULL,
  p_modalidad text DEFAULT NULL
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
    descripcion = nullif(btrim(coalesce(p_descripcion, '')), ''),
    provincia = nullif(btrim(coalesce(p_provincia, '')), ''),
    modalidad = nullif(btrim(coalesce(p_modalidad, '')), '')
  WHERE profile_id = v_uid;

  DELETE FROM organizacion_temas WHERE organizacion_id = v_uid AND hashtag_id <> ALL (p_temas);
  INSERT INTO organizacion_temas (organizacion_id, hashtag_id)
  SELECT v_uid, t FROM unnest(p_temas) AS t
  ON CONFLICT DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.actualizar_asociacion(text, text, text, uuid[], text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.actualizar_asociacion(text, text, text, uuid[], text, text) TO authenticated;

-- ─── el logo ──────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.poner_logo_asociacion(p_url text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM organizaciones WHERE profile_id = v_uid AND estado IN ('pendiente', 'aprobada')) THEN
    RAISE EXCEPTION 'Solo la cuenta de la asociación puede cambiar su logo';
  END IF;
  -- Solo un archivo de su propia carpeta del bucket de logos (o quitarlo).
  IF p_url IS NOT NULL AND p_url NOT LIKE ('https://%/storage/v1/object/public/logos/' || v_uid || '/%') THEN
    RAISE EXCEPTION 'Logo no válido';
  END IF;
  UPDATE organizaciones SET logo_url = p_url WHERE profile_id = v_uid;
END;
$$;

REVOKE ALL ON FUNCTION public.poner_logo_asociacion(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.poner_logo_asociacion(text) TO authenticated;

-- ─── seguir ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.asociacion_seguidores (
  organizacion_id uuid NOT NULL REFERENCES public.organizaciones(profile_id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  creado_en timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacion_id, profile_id),
  CHECK (organizacion_id <> profile_id)
);

CREATE INDEX IF NOT EXISTS asociacion_seguidores_profile_idx ON public.asociacion_seguidores (profile_id);

ALTER TABLE public.asociacion_seguidores ENABLE ROW LEVEL SECURITY;

-- Cada persona ve, añade y quita solo lo suyo. Solo se sigue a una asociación aprobada.
DROP POLICY IF EXISTS seguidores_select ON public.asociacion_seguidores;
CREATE POLICY seguidores_select ON public.asociacion_seguidores FOR SELECT TO authenticated
  USING (profile_id = (select auth.uid()));
DROP POLICY IF EXISTS seguidores_insert ON public.asociacion_seguidores;
CREATE POLICY seguidores_insert ON public.asociacion_seguidores FOR INSERT TO authenticated
  WITH CHECK (
    profile_id = (select auth.uid())
    AND EXISTS (SELECT 1 FROM organizaciones o WHERE o.profile_id = organizacion_id AND o.estado = 'aprobada')
  );
DROP POLICY IF EXISTS seguidores_delete ON public.asociacion_seguidores;
CREATE POLICY seguidores_delete ON public.asociacion_seguidores FOR DELETE TO authenticated
  USING (profile_id = (select auth.uid()));

REVOKE ALL ON public.asociacion_seguidores FROM anon;
GRANT SELECT, INSERT, DELETE ON public.asociacion_seguidores TO authenticated;

-- ─── la ficha pública: logo, provincia, modalidad y nº de seguidores ──────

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
     WHERE g.organizacion_id = o.profile_id AND (g.abierto OR g.solicitud) AND g.archivado_en IS NULL
  ), '[]'::json) AS grupos,
  coalesce((
    SELECT json_agg(json_build_object('titulo', r.titulo, 'url', r.url) ORDER BY r.orden)
      FROM organizacion_recursos r WHERE r.organizacion_id = o.profile_id
  ), '[]'::json) AS recursos,
  coalesce((
    SELECT json_agg(json_build_object(
             'id', e.id, 'titulo', e.titulo, 'empieza_en', e.empieza_en, 'modalidad', e.modalidad, 'plazas', e.plazas,
             'apuntados', (SELECT count(*) FROM encuentro_asistentes a WHERE a.encuentro_id = e.id)
           ) ORDER BY e.empieza_en)
      FROM encuentros e
     WHERE e.organizacion_id = o.profile_id AND e.grupo_id IS NULL AND e.cancelado_en IS NULL AND e.empieza_en > now()
  ), '[]'::json) AS encuentros,
  -- Nuevas, siempre al final: una vista solo admite columnas añadidas detrás.
  o.logo_url,
  o.provincia,
  o.modalidad,
  (SELECT count(*)::int FROM asociacion_seguidores s WHERE s.organizacion_id = o.profile_id) AS seguidores
FROM organizaciones o
WHERE o.estado = 'aprobada' AND o.slug IS NOT NULL;

REVOKE ALL ON public.asociaciones_publicas FROM anon, authenticated;
GRANT SELECT ON public.asociaciones_publicas TO anon, authenticated;

-- ─── la baja ──────────────────────────────────────────────────────────────
-- La de 20261214 más: a quién seguía (y quién la seguía, si es una asociación)
-- se borra, y la ficha pierde logo, provincia y modalidad.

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
  DELETE FROM grupo_solicitudes WHERE profile_id = v_uid;
  DELETE FROM grupo_votos WHERE profile_id = v_uid;
  DELETE FROM encuentro_asistentes WHERE profile_id = v_uid;
  DELETE FROM grupo_materiales WHERE autor_id = v_uid AND estado = 'pendiente';
  UPDATE grupos SET archivado_en = now() WHERE organizacion_id = v_uid AND archivado_en IS NULL;
  UPDATE encuentros SET cancelado_en = now() WHERE organizacion_id = v_uid AND cancelado_en IS NULL;
  DELETE FROM organizacion_temas WHERE organizacion_id = v_uid;
  DELETE FROM organizacion_recursos WHERE organizacion_id = v_uid;
  -- A quién seguía, y quién la seguía si es una asociación.
  DELETE FROM asociacion_seguidores WHERE profile_id = v_uid OR organizacion_id = v_uid;
  UPDATE organizaciones SET estado = 'baja', email_contacto = NULL, web = NULL, descripcion = NULL,
    logo_url = NULL, provincia = NULL, modalidad = NULL
   WHERE profile_id = v_uid;

  -- Lo que se queda pero deja de ser suyo. La ficha sobrevive, así que estas
  -- claves ajenas no se anulan solas: hay que hacerlo a mano.
  UPDATE guia_respuestas SET autor_id = NULL WHERE autor_id = v_uid;
  UPDATE grupo_materiales SET autor_id = NULL WHERE autor_id = v_uid;
  UPDATE grupo_encuestas SET creada_por = NULL WHERE creada_por = v_uid;
  UPDATE encuentros SET creado_por = NULL WHERE creado_por = v_uid;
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
