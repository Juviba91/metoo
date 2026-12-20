-- Asociaciones, segunda tanda: lo que hace que la ficha les sirva y que la
-- gente las encuentre.
--
-- 1. En la ficha: «Buscamos voluntarios», un enlace para colaborar (hazte
--    socio, dona…) y cuánto tardan en responder. Todo de opción cerrada salvo
--    el enlace, que solo admite https.
-- 2. Una publicación fijada en su ficha, y publicaciones con imagen. La imagen
--    solo la pueden poner las asociaciones aprobadas y solo desde su carpeta
--    del bucket `publicaciones` (lo vigila un disparador: la política de
--    INSERT de `posts` es de antes y no se toca).
-- 3. Cifras de la ficha: visitas y clics a la web / a colaborar, por día. Sin
--    quién: solo números. Tabla con RLS y sin políticas; se escribe por una
--    función y la asociación lee lo suyo por otra.
-- 4. Respuestas guardadas (hasta 3) para contestar mensajes. Tabla aparte
--    porque `organizaciones` se lee entera por cualquiera con sesión.
-- 5. Recordatorio por correo la víspera de un encuentro a quien se apuntó.
--
-- Se puede ejecutar más de una vez sin efecto.

ALTER TABLE public.organizaciones
  ADD COLUMN IF NOT EXISTS busca_voluntarios boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS url_colabora text CHECK (url_colabora IS NULL OR (url_colabora ~ '^https://' AND char_length(url_colabora) <= 300)),
  ADD COLUMN IF NOT EXISTS respuesta text CHECK (respuesta IS NULL OR respuesta IN ('mismo_dia', 'dias', 'semana')),
  ADD COLUMN IF NOT EXISTS publicacion_fijada uuid REFERENCES public.posts(id) ON DELETE SET NULL;

ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS imagen_url text CHECK (imagen_url IS NULL OR imagen_url ~ '^https://');

ALTER TABLE public.encuentros
  ADD COLUMN IF NOT EXISTS recordado_en timestamptz;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('publicaciones', 'publicaciones', true, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- ─── imagen en una publicación: solo asociaciones, solo de su carpeta ─────

CREATE OR REPLACE FUNCTION public.comprobar_imagen_post()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.imagen_url IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.imagen_url IS NOT DISTINCT FROM OLD.imagen_url THEN
    RETURN NEW;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM organizaciones WHERE profile_id = NEW.author_id AND estado = 'aprobada')
     OR NEW.imagen_url NOT LIKE ('https://%/storage/v1/object/public/publicaciones/' || NEW.author_id || '/%') THEN
    RAISE EXCEPTION 'Imagen no válida';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.comprobar_imagen_post() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS posts_comprobar_imagen ON public.posts;
CREATE TRIGGER posts_comprobar_imagen
  BEFORE INSERT OR UPDATE OF imagen_url ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.comprobar_imagen_post();

-- ─── lo nuevo de la ficha ─────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.actualizar_asociacion_extra(
  p_busca_voluntarios boolean,
  p_url_colabora text,
  p_respuesta text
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
  UPDATE organizaciones SET
    busca_voluntarios = coalesce(p_busca_voluntarios, false),
    url_colabora = nullif(btrim(coalesce(p_url_colabora, '')), ''),
    respuesta = nullif(btrim(coalesce(p_respuesta, '')), '')
  WHERE profile_id = v_uid;
END;
$$;

REVOKE ALL ON FUNCTION public.actualizar_asociacion_extra(boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.actualizar_asociacion_extra(boolean, text, text) TO authenticated;

-- Fijar (o soltar, con NULL) una publicación propia en la ficha.
CREATE OR REPLACE FUNCTION public.fijar_publicacion(p_post uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM organizaciones WHERE profile_id = v_uid AND estado = 'aprobada') THEN
    RAISE EXCEPTION 'Solo una asociación aprobada puede fijar publicaciones';
  END IF;
  IF p_post IS NOT NULL AND NOT EXISTS (SELECT 1 FROM posts WHERE id = p_post AND author_id = v_uid) THEN
    RAISE EXCEPTION 'Solo puedes fijar una publicación tuya';
  END IF;
  UPDATE organizaciones SET publicacion_fijada = p_post WHERE profile_id = v_uid;
END;
$$;

REVOKE ALL ON FUNCTION public.fijar_publicacion(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fijar_publicacion(uuid) TO authenticated;

-- ─── cifras de la ficha ───────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.asociacion_visitas (
  organizacion_id uuid NOT NULL REFERENCES public.organizaciones(profile_id) ON DELETE CASCADE,
  dia date NOT NULL DEFAULT current_date,
  visitas integer NOT NULL DEFAULT 0,
  clics_web integer NOT NULL DEFAULT 0,
  clics_colabora integer NOT NULL DEFAULT 0,
  PRIMARY KEY (organizacion_id, dia)
);

ALTER TABLE public.asociacion_visitas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.asociacion_visitas FROM anon, authenticated;

-- Lo llama la ficha (con o sin sesión). Solo suma; no guarda quién.
CREATE OR REPLACE FUNCTION public.contar_visita_asociacion(p_slug text, p_tipo text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_org uuid;
BEGIN
  IF p_tipo NOT IN ('visita', 'web', 'colabora') THEN
    RETURN;
  END IF;
  SELECT profile_id INTO v_org FROM organizaciones WHERE slug = p_slug AND estado = 'aprobada';
  IF v_org IS NULL THEN
    RETURN;
  END IF;
  -- La propia asociación mirando su ficha no cuenta.
  IF v_org = auth.uid() THEN
    RETURN;
  END IF;
  INSERT INTO asociacion_visitas AS v (organizacion_id, dia, visitas, clics_web, clics_colabora)
  VALUES (v_org, current_date,
          (p_tipo = 'visita')::int, (p_tipo = 'web')::int, (p_tipo = 'colabora')::int)
  ON CONFLICT (organizacion_id, dia) DO UPDATE SET
    visitas = v.visitas + EXCLUDED.visitas,
    clics_web = v.clics_web + EXCLUDED.clics_web,
    clics_colabora = v.clics_colabora + EXCLUDED.clics_colabora;
END;
$$;

REVOKE ALL ON FUNCTION public.contar_visita_asociacion(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.contar_visita_asociacion(text, text) TO anon, authenticated;

-- Las cifras de la propia asociación entre dos fechas (incluidas).
CREATE OR REPLACE FUNCTION public.cifras_ficha(p_desde date, p_hasta date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM organizaciones WHERE profile_id = v_uid) THEN
    RAISE EXCEPTION 'Solo la cuenta de la asociación puede ver sus cifras';
  END IF;
  RETURN jsonb_build_object(
    'visitas', (SELECT coalesce(sum(visitas), 0) FROM asociacion_visitas WHERE organizacion_id = v_uid AND dia BETWEEN p_desde AND p_hasta),
    'clics_web', (SELECT coalesce(sum(clics_web), 0) FROM asociacion_visitas WHERE organizacion_id = v_uid AND dia BETWEEN p_desde AND p_hasta),
    'clics_colabora', (SELECT coalesce(sum(clics_colabora), 0) FROM asociacion_visitas WHERE organizacion_id = v_uid AND dia BETWEEN p_desde AND p_hasta),
    'seguidores_nuevos', (SELECT count(*) FROM asociacion_seguidores WHERE organizacion_id = v_uid AND creado_en >= p_desde AND creado_en < p_hasta + 1),
    'seguidores', (SELECT count(*) FROM asociacion_seguidores WHERE organizacion_id = v_uid),
    'conversaciones', (SELECT count(*) FROM connections WHERE volunteer_id = v_uid AND created_at >= p_desde AND created_at < p_hasta + 1)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.cifras_ficha(date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cifras_ficha(date, date) TO authenticated;

-- ─── respuestas guardadas ─────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.organizacion_respuestas (
  organizacion_id uuid NOT NULL REFERENCES public.organizaciones(profile_id) ON DELETE CASCADE,
  orden smallint NOT NULL CHECK (orden BETWEEN 1 AND 3),
  texto text NOT NULL CHECK (char_length(texto) BETWEEN 1 AND 500),
  PRIMARY KEY (organizacion_id, orden)
);

ALTER TABLE public.organizacion_respuestas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS respuestas_select ON public.organizacion_respuestas;
CREATE POLICY respuestas_select ON public.organizacion_respuestas FOR SELECT TO authenticated
  USING (organizacion_id = (select auth.uid()));
REVOKE ALL ON public.organizacion_respuestas FROM anon, authenticated;
GRANT SELECT ON public.organizacion_respuestas TO authenticated;

-- Sustituye todas de una vez (las vacías se descartan).
CREATE OR REPLACE FUNCTION public.guardar_respuestas(p_textos text[])
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM organizaciones WHERE profile_id = v_uid AND estado IN ('pendiente', 'aprobada')) THEN
    RAISE EXCEPTION 'Solo la cuenta de la asociación puede guardar respuestas';
  END IF;
  DELETE FROM organizacion_respuestas WHERE organizacion_id = v_uid;
  INSERT INTO organizacion_respuestas (organizacion_id, orden, texto)
  SELECT v_uid, row_number() OVER (ORDER BY n), t
    FROM (SELECT btrim(x) AS t, n FROM unnest(coalesce(p_textos, '{}')) WITH ORDINALITY AS u(x, n)) s
   WHERE t <> ''
   ORDER BY n
   LIMIT 3;
END;
$$;

REVOKE ALL ON FUNCTION public.guardar_respuestas(text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guardar_respuestas(text[]) TO authenticated;

-- ─── la ficha pública ─────────────────────────────────────────────────────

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
  o.logo_url,
  o.provincia,
  o.modalidad,
  (SELECT count(*)::int FROM asociacion_seguidores s WHERE s.organizacion_id = o.profile_id) AS seguidores,
  -- Nuevas, siempre al final: una vista solo admite columnas añadidas detrás.
  o.busca_voluntarios,
  o.url_colabora,
  o.respuesta,
  (SELECT json_build_object('id', p.id, 'content', p.content, 'imagen_url', p.imagen_url, 'created_at', p.created_at)
     FROM posts p WHERE p.id = o.publicacion_fijada AND p.author_id = o.profile_id) AS fijada
FROM organizaciones o
WHERE o.estado = 'aprobada' AND o.slug IS NOT NULL;

REVOKE ALL ON public.asociaciones_publicas FROM anon, authenticated;
GRANT SELECT ON public.asociaciones_publicas TO anon, authenticated;

-- ─── recordatorio la víspera de un encuentro ──────────────────────────────
-- Cada hora: los encuentros que empiezan en las próximas 24 h (y no en menos
-- de 2, para no avisar tarde), sin recordar aún. Un correo a cada persona
-- apuntada; respeta «avisos por correo» de Ajustes. El asunto no lleva el
-- título (lo escribe la asociación, pero sale en la pantalla de bloqueo y el
-- tema de un encuentro ya dice algo de quien va).

CREATE OR REPLACE FUNCTION public.recordar_encuentros()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  e record;
  a record;
  v_enviados integer := 0;
BEGIN
  FOR e IN
    SELECT en.id, en.titulo, en.empieza_en, en.modalidad, en.lugar, en.grupo_id, o.nombre AS org
      FROM encuentros en JOIN organizaciones o ON o.profile_id = en.organizacion_id
     WHERE en.cancelado_en IS NULL AND en.recordado_en IS NULL
       AND en.empieza_en > now() + interval '2 hours'
       AND en.empieza_en <= now() + interval '24 hours'
     FOR UPDATE OF en SKIP LOCKED
  LOOP
    FOR a IN SELECT profile_id FROM encuentro_asistentes WHERE encuentro_id = e.id LOOP
      BEGIN
        IF encolar_correo(
          a.profile_id,
          'Recordatorio: tienes un encuentro en metoo',
          '<p>Hola,</p>'
            || '<p>Te recordamos que te apuntaste a <strong>' || escapar_html(e.titulo) || '</strong>, de '
            || escapar_html(e.org) || ':</p>'
            || '<p><strong>' || to_char(e.empieza_en AT TIME ZONE 'Europe/Madrid', 'DD/MM/YYYY "a las" HH24:MI') || '</strong>'
            || ' · ' || CASE WHEN e.modalidad = 'online' THEN 'Online' ELSE 'Presencial' END
            || '<br>' || escapar_html(e.lugar) || '</p>'
            || '<p><a href="https://www.metoonetwork.xyz/dashboard/encuentros">Ver el encuentro →</a></p>'
            || '<p style="color:#888;font-size:12px">Si al final no puedes ir, bórrate desde la app: así queda la plaza libre para otra persona.</p>',
          true
        ) THEN
          v_enviados := v_enviados + 1;
        END IF;
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'recordar_encuentros: %', SQLERRM;
      END;
    END LOOP;
    UPDATE encuentros SET recordado_en = now() WHERE id = e.id;
  END LOOP;
  RETURN v_enviados;
END;
$$;

REVOKE ALL ON FUNCTION public.recordar_encuentros() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule('recordar-encuentros', '23 * * * *', 'SELECT public.recordar_encuentros()');
  END IF;
END
$$;

-- ─── la baja ──────────────────────────────────────────────────────────────
-- La de 20261220 más: respuestas guardadas y cifras de la ficha se borran, y
-- la ficha pierde lo nuevo.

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
  DELETE FROM organizacion_respuestas WHERE organizacion_id = v_uid;
  DELETE FROM asociacion_visitas WHERE organizacion_id = v_uid;
  -- A quién seguía, y quién la seguía si es una asociación.
  DELETE FROM asociacion_seguidores WHERE profile_id = v_uid OR organizacion_id = v_uid;
  UPDATE organizaciones SET estado = 'baja', email_contacto = NULL, web = NULL, descripcion = NULL,
    logo_url = NULL, provincia = NULL, modalidad = NULL,
    busca_voluntarios = false, url_colabora = NULL, respuesta = NULL, publicacion_fijada = NULL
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
