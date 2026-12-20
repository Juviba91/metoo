-- Asociaciones, tercera tanda.
--
-- 1. Lista de espera en los encuentros llenos. Quien llega cuando no quedan
--    plazas se apunta a la espera; si alguien suelta su plaza, pasa sola al
--    primero de la lista y se le avisa por correo. Lo hace un disparador, así
--    vale para «No voy a ir» y para la baja. Quién espera solo lo ve cada uno
--    de sí mismo (y su puesto, por una función).
-- 2. Tiempo de respuesta calculado: la mediana de lo que tarda la asociación
--    en contestar a quien le escribe (últimos 180 días, con al menos 3
--    conversaciones; lo que lleva más de 7 días sin respuesta cuenta como
--    lento). La ficha enseña esto en vez de lo que declara la asociación, y
--    si es lento no enseña nada: solo se dice lo que es verdad.
--
-- Se puede ejecutar más de una vez sin efecto.

-- ─── lista de espera ──────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.encuentro_espera (
  encuentro_id uuid NOT NULL REFERENCES public.encuentros(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  creado_en timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (encuentro_id, profile_id)
);

CREATE INDEX IF NOT EXISTS encuentro_espera_orden_idx ON public.encuentro_espera (encuentro_id, creado_en);

ALTER TABLE public.encuentro_espera ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS espera_select ON public.encuentro_espera;
CREATE POLICY espera_select ON public.encuentro_espera FOR SELECT TO authenticated
  USING (profile_id = (select auth.uid()));
REVOKE ALL ON public.encuentro_espera FROM anon, authenticated;
GRANT SELECT ON public.encuentro_espera TO authenticated;

CREATE OR REPLACE FUNCTION public.apuntarse_espera(p_encuentro uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE e encuentros%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;
  SELECT * INTO e FROM encuentros WHERE id = p_encuentro FOR UPDATE;
  IF e.id IS NULL OR NOT puede_ver_encuentro(p_encuentro) THEN
    RAISE EXCEPTION 'Este encuentro no existe';
  END IF;
  IF e.cancelado_en IS NOT NULL OR e.empieza_en < now() THEN
    RAISE EXCEPTION 'Este encuentro ya no admite gente';
  END IF;
  IF EXISTS (SELECT 1 FROM encuentro_asistentes WHERE encuentro_id = p_encuentro AND profile_id = auth.uid()) THEN
    RETURN;
  END IF;
  IF e.plazas IS NULL OR (SELECT count(*) FROM encuentro_asistentes WHERE encuentro_id = p_encuentro) < e.plazas THEN
    RAISE EXCEPTION 'Todavía quedan plazas: apúntate directamente';
  END IF;
  INSERT INTO encuentro_espera (encuentro_id, profile_id) VALUES (p_encuentro, auth.uid())
  ON CONFLICT DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.apuntarse_espera(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apuntarse_espera(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.salir_espera(p_encuentro uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  DELETE FROM encuentro_espera WHERE encuentro_id = p_encuentro AND profile_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.salir_espera(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salir_espera(uuid) TO authenticated;

-- Mi puesto en la lista (1 = el siguiente), o NULL si no estoy.
CREATE OR REPLACE FUNCTION public.mi_puesto_espera(p_encuentro uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT (SELECT count(*)::int FROM encuentro_espera o
           WHERE o.encuentro_id = p_encuentro AND (o.creado_en, o.profile_id) <= (y.creado_en, y.profile_id))
    FROM encuentro_espera y
   WHERE y.encuentro_id = p_encuentro AND y.profile_id = auth.uid()
$$;

REVOKE ALL ON FUNCTION public.mi_puesto_espera(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mi_puesto_espera(uuid) TO authenticated;

-- Al quedar una plaza libre, al primero de la espera. Un correo para que lo
-- sepa (respeta «avisos por correo»; si los tiene apagados, lo ve en la app).
CREATE OR REPLACE FUNCTION public.dar_plaza_de_espera()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  e encuentros%ROWTYPE;
  v_siguiente uuid;
BEGIN
  SELECT * INTO e FROM encuentros WHERE id = OLD.encuentro_id FOR UPDATE;
  IF e.id IS NULL OR e.cancelado_en IS NOT NULL OR e.empieza_en < now() OR e.plazas IS NULL THEN
    RETURN NULL;
  END IF;
  IF (SELECT count(*) FROM encuentro_asistentes WHERE encuentro_id = e.id) >= e.plazas THEN
    RETURN NULL;
  END IF;
  SELECT w.profile_id INTO v_siguiente
    FROM encuentro_espera w JOIN profiles p ON p.id = w.profile_id AND p.deleted_at IS NULL
   WHERE w.encuentro_id = e.id
   ORDER BY w.creado_en, w.profile_id
   LIMIT 1;
  IF v_siguiente IS NULL THEN
    RETURN NULL;
  END IF;
  DELETE FROM encuentro_espera WHERE encuentro_id = e.id AND profile_id = v_siguiente;
  INSERT INTO encuentro_asistentes (encuentro_id, profile_id) VALUES (e.id, v_siguiente) ON CONFLICT DO NOTHING;
  BEGIN
    PERFORM encolar_correo(
      v_siguiente,
      'Se ha liberado una plaza para ti en metoo',
      '<p>Hola,</p><p>Se ha liberado una plaza en <strong>' || escapar_html(e.titulo) || '</strong> y ya estás apuntado. Es el '
        || to_char(e.empieza_en AT TIME ZONE 'Europe/Madrid', 'DD/MM/YYYY "a las" HH24:MI') || '.</p>'
        || '<p><a href="https://www.metoonetwork.xyz/dashboard/encuentros/' || e.id || '">Ver el lugar y quién va →</a></p>'
        || '<p style="color:#888;font-size:12px">Si ya no puedes ir, bórrate desde la app y la plaza pasará a la siguiente persona.</p>',
      true
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'dar_plaza_de_espera: %', SQLERRM;
  END;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.dar_plaza_de_espera() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS encuentro_asistentes_dar_plaza ON public.encuentro_asistentes;
CREATE TRIGGER encuentro_asistentes_dar_plaza
  AFTER DELETE ON public.encuentro_asistentes
  FOR EACH ROW EXECUTE FUNCTION public.dar_plaza_de_espera();

-- Quien se apunta deja de esperar (por si se apuntó directamente al quedar sitio).
CREATE OR REPLACE FUNCTION public.quitar_de_espera_al_apuntarse()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  DELETE FROM encuentro_espera WHERE encuentro_id = NEW.encuentro_id AND profile_id = NEW.profile_id;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.quitar_de_espera_al_apuntarse() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS encuentro_asistentes_quitar_espera ON public.encuentro_asistentes;
CREATE TRIGGER encuentro_asistentes_quitar_espera
  AFTER INSERT ON public.encuentro_asistentes
  FOR EACH ROW EXECUTE FUNCTION public.quitar_de_espera_al_apuntarse();

-- ─── tiempo de respuesta calculado ────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.respuesta_calculada(p_org uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH conversaciones AS (
    SELECT c.created_at,
           (SELECT min(m.created_at) FROM messages m WHERE m.connection_id = c.id AND m.sender_id = p_org) AS contesto
      FROM connections c
     WHERE c.volunteer_id = p_org AND c.created_at > now() - interval '180 days'
  ), horas AS (
    SELECT CASE WHEN contesto IS NULL THEN 24 * 8
                ELSE extract(epoch FROM contesto - created_at) / 3600 END AS h
      FROM conversaciones
     -- Las que aún no tienen respuesta pero son recientes no cuentan todavía.
     WHERE contesto IS NOT NULL OR created_at < now() - interval '7 days'
  )
  SELECT CASE
           WHEN count(*) < 3 THEN NULL
           WHEN percentile_cont(0.5) WITHIN GROUP (ORDER BY h) <= 24 THEN 'mismo_dia'
           WHEN percentile_cont(0.5) WITHIN GROUP (ORDER BY h) <= 72 THEN 'dias'
           WHEN percentile_cont(0.5) WITHIN GROUP (ORDER BY h) <= 168 THEN 'semana'
           ELSE 'lento'
         END
    FROM horas
$$;

-- La vista pública la llama en nombre de quien la lee: sin este permiso la vista
-- entera falla (y con ella el directorio, la portada y Inicio). Solo devuelve un
-- tramo de tiempo de respuesta, que ya sale en la ficha.
REVOKE ALL ON FUNCTION public.respuesta_calculada(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.respuesta_calculada(uuid) TO anon, authenticated;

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
     FROM posts p WHERE p.id = o.publicacion_fijada AND p.author_id = o.profile_id) AS fijada,
  respuesta_calculada(o.profile_id) AS respuesta_calculada
FROM organizaciones o
WHERE o.estado = 'aprobada' AND o.slug IS NOT NULL;

REVOKE ALL ON public.asociaciones_publicas FROM anon, authenticated;
GRANT SELECT ON public.asociaciones_publicas TO anon, authenticated;

-- ─── la baja ──────────────────────────────────────────────────────────────
-- La de 20261221 más: la lista de espera se borra (antes que las plazas).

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
  -- La espera antes que las plazas: al soltar una plaza se le da a quien espera.
  DELETE FROM encuentro_espera WHERE profile_id = v_uid;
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
