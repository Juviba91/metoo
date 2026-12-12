-- Sin equipo: las asociaciones lo llevan con su cuenta.
--
-- El equipo (personas que entraban con su cuenta y llevaban los grupos con una
-- insignia) complicaba más de lo que daba: dos clases de personas dentro de un
-- grupo, una insignia que gestionar, un enlace que podía circular de más y un
-- tratamiento de datos más que explicar. La asociación lleva todo con su cuenta
-- única, que entra sin contraseña, con un enlace al correo, así que puede ser un
-- buzón compartido de la entidad (info@…).
--
-- Quita las tablas, las funciones y la insignia del equipo, y deja las demás
-- funciones como estaban pero sin mirar al equipo. Cuando se escribió no había
-- ningún equipo ni ninguna asociación en la base, así que no se pierde nada.
--
-- Se puede ejecutar más de una vez sin efecto.

-- ─── quién lleva un grupo: solo la cuenta de la asociación ────────────────

CREATE OR REPLACE FUNCTION public.es_de_organizacion(p_org uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT p_org = auth.uid()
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

-- El material de la asociación sale publicado; el de los demás, pendiente.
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

-- El alta ya no crea el código del equipo.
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
        || '</strong> y ya está aprobada. Desde ahora puedes crear grupos y convocar encuentros, y tenéis ficha pública.</p>'
        || '<p><a href="https://www.metoonetwork.xyz/dashboard/asociacion">Ir al panel de la asociación →</a></p>'
    ELSE
      '<p>Hola,</p><p>No hemos podido aprobar el alta de <strong>' || replace(replace(v_nombre, '<', '&lt;'), '>', '&gt;')
        || '</strong>. Si crees que es un error, contesta a este correo y lo vemos.</p>'
    END,
    false
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.crear_grupo(
  p_organizacion uuid, p_hashtag uuid, p_nombre text, p_descripcion text, p_abierto boolean,
  p_solicitud boolean DEFAULT false, p_bienvenida text DEFAULT NULL
)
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

  INSERT INTO grupos (organizacion_id, hashtag_id, nombre, descripcion, abierto, solicitud, bienvenida)
  VALUES (
    p_organizacion, p_hashtag, btrim(p_nombre), nullif(btrim(coalesce(p_descripcion, '')), ''),
    coalesce(p_abierto, true), NOT coalesce(p_abierto, true) AND coalesce(p_solicitud, false),
    nullif(btrim(coalesce(p_bienvenida, '')), '')
  )
  RETURNING id INTO v_id;

  INSERT INTO grupo_invitaciones (grupo_id) VALUES (v_id);
  -- La asociación también es miembro: así lee, escribe y lleva su «sin leer»
  -- como cualquiera.
  INSERT INTO grupo_miembros (grupo_id, profile_id, consentimiento_en) VALUES (v_id, p_organizacion, now());

  RETURN v_id;
END;
$$;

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
  IF p_perfil = v_org THEN
    RAISE EXCEPTION 'No puedes sacar a quien lleva el grupo';
  END IF;
  UPDATE grupo_miembros SET expulsado_en = now()
   WHERE grupo_id = p_grupo AND profile_id = p_perfil AND expulsado_en IS NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.fijar_aviso_grupo(p_grupo uuid, p_texto text, p_correo boolean)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_grupo grupos%ROWTYPE;
  v_texto text := nullif(btrim(coalesce(p_texto, '')), '');
  v_n integer := 0;
  m record;
BEGIN
  IF NOT es_dueno_grupo(p_grupo) THEN
    RAISE EXCEPTION 'No puedes fijar avisos en este grupo';
  END IF;
  SELECT * INTO v_grupo FROM grupos WHERE id = p_grupo;
  IF p_correo AND v_texto IS NOT NULL AND v_grupo.aviso_correo_en > now() - interval '1 day' THEN
    RAISE EXCEPTION 'Solo se puede avisar por correo una vez al día';
  END IF;

  UPDATE grupos SET
    aviso = v_texto,
    aviso_en = CASE WHEN v_texto IS NULL THEN NULL ELSE now() END,
    aviso_correo_en = CASE WHEN p_correo AND v_texto IS NOT NULL THEN now() ELSE aviso_correo_en END
  WHERE id = p_grupo;

  IF p_correo AND v_texto IS NOT NULL THEN
    FOR m IN
      SELECT gm.profile_id FROM grupo_miembros gm
       WHERE gm.grupo_id = p_grupo AND gm.expulsado_en IS NULL
         AND gm.profile_id <> v_grupo.organizacion_id
    LOOP
      IF encolar_correo(
        m.profile_id,
        'Aviso nuevo en tu grupo de metoo',
        '<p>Hay un aviso nuevo en el grupo <strong>' || replace(replace(v_grupo.nombre, '<', '&lt;'), '>', '&gt;')
          || '</strong>.</p><p><a href="https://www.metoonetwork.xyz/dashboard/grupos/' || p_grupo || '">Leerlo →</a></p>',
        true
      ) THEN
        v_n := v_n + 1;
      END IF;
    END LOOP;
  END IF;
  RETURN v_n;
END;
$$;

CREATE OR REPLACE FUNCTION public.avisar_riesgo_grupo(p_mensaje bigint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_grupo grupos%ROWTYPE;
  v_id bigint;
  q record;
BEGIN
  UPDATE grupo_mensajes SET riesgo_avisado_en = now()
   WHERE id = p_mensaje AND autor_id = auth.uid() AND riesgo_avisado_en IS NULL
     AND creado_en > now() - interval '10 minutes'
  RETURNING id INTO v_id;
  IF v_id IS NULL THEN
    RETURN;
  END IF;

  SELECT g.* INTO v_grupo FROM grupos g JOIN grupo_mensajes m ON m.grupo_id = g.id WHERE m.id = p_mensaje;
  FOR q IN SELECT v_grupo.organizacion_id AS id LOOP
    PERFORM encolar_correo(
      q.id,
      '⚠️ Posible riesgo en un grupo de metoo: míralo ya',
      '<p>Alguien ha escrito en el grupo <strong>' || replace(replace(v_grupo.nombre, '<', '&lt;'), '>', '&gt;')
        || '</strong> algo que puede indicar que está en riesgo.</p>'
        || '<p><a href="https://www.metoonetwork.xyz/dashboard/grupos/' || v_grupo.id || '">Abrir el grupo →</a></p>'
        || '<p>Si crees que hay peligro inmediato, llama al 112.</p>',
      false
    );
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.informe_asociacion(p_org uuid, p_desde date, p_hasta date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_desde timestamptz := p_desde::timestamptz;
  v_hasta timestamptz := (p_hasta + 1)::timestamptz;
  v jsonb;
BEGIN
  IF NOT es_de_organizacion(p_org) THEN
    RAISE EXCEPTION 'No puedes ver el informe de esta asociación';
  END IF;

  WITH quien_lleva AS (
    SELECT p_org AS id
  ), sus_grupos AS (
    SELECT id, nombre, hashtag_id, archivado_en FROM grupos WHERE organizacion_id = p_org
  ), meses AS (
    SELECT generate_series(date_trunc('month', v_desde), date_trunc('month', v_hasta - interval '1 second'), interval '1 month') AS mes
  )
  SELECT jsonb_build_object(
    'grupos_activos', (SELECT count(*) FROM sus_grupos WHERE archivado_en IS NULL),
    'personas_ahora', (SELECT count(DISTINCT gm.profile_id) FROM grupo_miembros gm JOIN sus_grupos g ON g.id = gm.grupo_id
                        WHERE g.archivado_en IS NULL AND gm.expulsado_en IS NULL AND gm.profile_id NOT IN (SELECT id FROM quien_lleva)),
    'meses', (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'mes', to_char(m.mes, 'YYYY-MM'),
        'nuevas_personas', (SELECT count(*) FROM grupo_miembros gm JOIN sus_grupos g ON g.id = gm.grupo_id
                             WHERE gm.unido_en >= m.mes AND gm.unido_en < m.mes + interval '1 month'
                               AND gm.unido_en >= v_desde AND gm.unido_en < v_hasta
                               AND gm.profile_id NOT IN (SELECT id FROM quien_lleva)),
        'mensajes', (SELECT count(*) FROM grupo_mensajes x JOIN sus_grupos g ON g.id = x.grupo_id
                      WHERE x.creado_en >= greatest(m.mes, v_desde) AND x.creado_en < least(m.mes + interval '1 month', v_hasta)
                        AND x.autor_id NOT IN (SELECT id FROM quien_lleva)),
        'personas_que_escriben', (SELECT count(DISTINCT x.autor_id) FROM grupo_mensajes x JOIN sus_grupos g ON g.id = x.grupo_id
                      WHERE x.creado_en >= greatest(m.mes, v_desde) AND x.creado_en < least(m.mes + interval '1 month', v_hasta)
                        AND x.autor_id NOT IN (SELECT id FROM quien_lleva)),
        'encuentros', (SELECT count(*) FROM encuentros e WHERE e.organizacion_id = p_org AND e.cancelado_en IS NULL
                        AND e.empieza_en >= greatest(m.mes, v_desde) AND e.empieza_en < least(m.mes + interval '1 month', v_hasta)),
        'asistentes', (SELECT count(*) FROM encuentro_asistentes a JOIN encuentros e ON e.id = a.encuentro_id
                        WHERE e.organizacion_id = p_org AND e.cancelado_en IS NULL
                          AND e.empieza_en >= greatest(m.mes, v_desde) AND e.empieza_en < least(m.mes + interval '1 month', v_hasta))
      ) ORDER BY m.mes), '[]'::jsonb) FROM meses m),
    'por_tema', (SELECT coalesce(jsonb_agg(jsonb_build_object('tema', t.label, 'personas', t.n) ORDER BY t.n DESC), '[]'::jsonb)
                  FROM (SELECT h.label, count(DISTINCT gm.profile_id) AS n
                          FROM grupo_miembros gm JOIN sus_grupos g ON g.id = gm.grupo_id JOIN hashtags h ON h.id = g.hashtag_id
                         WHERE gm.expulsado_en IS NULL AND gm.unido_en < v_hasta
                           AND gm.profile_id NOT IN (SELECT id FROM quien_lleva)
                         GROUP BY h.label) t),
    'encuestas', (SELECT count(*) FROM grupo_encuestas en JOIN sus_grupos g ON g.id = en.grupo_id
                   WHERE en.creada_en >= v_desde AND en.creada_en < v_hasta),
    'votos', (SELECT count(*) FROM grupo_votos vo JOIN grupo_encuestas en ON en.id = vo.encuesta_id JOIN sus_grupos g ON g.id = en.grupo_id
               WHERE en.creada_en >= v_desde AND en.creada_en < v_hasta)
  ) INTO v;
  RETURN v;
END;
$$;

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
  UPDATE organizaciones SET estado = 'baja', email_contacto = NULL, web = NULL, descripcion = NULL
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

-- ─── fuera el equipo ──────────────────────────────────────────────────────
-- Después de redefinir lo que lo mencionaba.

DROP FUNCTION IF EXISTS public.codigo_equipo(boolean);
DROP FUNCTION IF EXISTS public.ficha_equipo(text);
DROP FUNCTION IF EXISTS public.unirse_a_equipo(text);
DROP FUNCTION IF EXISTS public.quitar_del_equipo(uuid, uuid);
DROP FUNCTION IF EXISTS public.mostrar_insignia(uuid, boolean);
DROP FUNCTION IF EXISTS public.insignias(uuid[]);

DROP TABLE IF EXISTS public.organizacion_equipo;
DROP TABLE IF EXISTS public.organizacion_invitaciones;
