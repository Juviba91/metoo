-- Asociaciones, fase 2: lo que hace que a una asociación le compense estar.
--
-- En los grupos:
--   · Solicitud para entrar: un tercer modo además de abierto y con
--     invitación. Se pide desde la ficha (aceptando las condiciones) y lo
--     acepta la asociación o su equipo.
--   · Aviso fijado arriba del chat, con correo opcional a los miembros (sin el
--     texto: solo que hay un aviso). Como mucho un correo al día por grupo.
--   · Bienvenida: un texto que se ve antes de entrar y al llegar.
--   · Encuestas de opción cerrada. Anónimas de verdad: nadie (ni la
--     asociación) puede leer quién votó qué; solo los recuentos.
--   · Aviso de riesgo: si alguien escribe algo que suena a riesgo, la app
--     avisa por correo a la asociación y a su equipo (sin el texto).
--
-- Fuera de los grupos:
--   · Encuentros con fecha y plazas, de la asociación (abiertos) o de un
--     grupo. Los apuntados se ven entre sí; el lugar o el enlace solo lo ven
--     ellos y la asociación.
--   · Recursos en la ficha pública (enlaces y teléfonos).
--   · Insignia «Equipo de …» en el perfil, solo si la persona la activa.
--   · Informe de actividad con cifras, para memorias y subvenciones.
--
-- Se puede ejecutar más de una vez sin efecto.

-- ─── grupos: modo con solicitud, aviso y bienvenida ───────────────────────

ALTER TABLE public.grupos
  ADD COLUMN IF NOT EXISTS solicitud boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS aviso text CHECK (aviso IS NULL OR char_length(aviso) BETWEEN 1 AND 500),
  ADD COLUMN IF NOT EXISTS aviso_en timestamptz,
  ADD COLUMN IF NOT EXISTS aviso_correo_en timestamptz,
  ADD COLUMN IF NOT EXISTS bienvenida text CHECK (bienvenida IS NULL OR char_length(bienvenida) BETWEEN 1 AND 500);

CREATE TABLE IF NOT EXISTS public.grupo_solicitudes (
  grupo_id uuid NOT NULL REFERENCES public.grupos(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  creada_en timestamptz NOT NULL DEFAULT now(),
  -- Las condiciones se aceptan al pedir; al aceptar, esta es la fecha que vale.
  consentimiento_en timestamptz NOT NULL,
  -- Rechazada: no puede volver a pedirlo.
  rechazada_en timestamptz,
  PRIMARY KEY (grupo_id, profile_id)
);

ALTER TABLE public.grupo_mensajes ADD COLUMN IF NOT EXISTS riesgo_avisado_en timestamptz;

-- ─── encuestas ────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.grupo_encuestas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  grupo_id uuid NOT NULL REFERENCES public.grupos(id) ON DELETE CASCADE,
  pregunta text NOT NULL CHECK (char_length(pregunta) BETWEEN 3 AND 200),
  opciones text[] NOT NULL CHECK (array_length(opciones, 1) BETWEEN 2 AND 6),
  creada_por uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  creada_en timestamptz NOT NULL DEFAULT now(),
  cerrada_en timestamptz
);
CREATE INDEX IF NOT EXISTS grupo_encuestas_grupo ON public.grupo_encuestas (grupo_id, creada_en);

CREATE TABLE IF NOT EXISTS public.grupo_votos (
  encuesta_id uuid NOT NULL REFERENCES public.grupo_encuestas(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  opcion smallint NOT NULL CHECK (opcion >= 0),
  PRIMARY KEY (encuesta_id, profile_id)
);

-- ─── encuentros ───────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.encuentros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES public.organizaciones(profile_id) ON DELETE CASCADE,
  -- Si es de un grupo, solo lo ven sus miembros. Si no, cualquiera con cuenta
  -- (y, sin el lugar, la ficha pública).
  grupo_id uuid REFERENCES public.grupos(id) ON DELETE CASCADE,
  titulo text NOT NULL CHECK (char_length(titulo) BETWEEN 3 AND 120),
  descripcion text CHECK (descripcion IS NULL OR char_length(descripcion) <= 600),
  empieza_en timestamptz NOT NULL,
  duracion_min int NOT NULL DEFAULT 60 CHECK (duracion_min BETWEEN 15 AND 600),
  modalidad text NOT NULL CHECK (modalidad IN ('presencial', 'online')),
  -- Dirección o enlace de la videollamada. Solo para quien se apunta.
  lugar text NOT NULL CHECK (char_length(lugar) BETWEEN 3 AND 300),
  plazas int CHECK (plazas IS NULL OR plazas BETWEEN 1 AND 1000),
  creado_por uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  creado_en timestamptz NOT NULL DEFAULT now(),
  cancelado_en timestamptz
);
CREATE INDEX IF NOT EXISTS encuentros_org ON public.encuentros (organizacion_id, empieza_en);

CREATE TABLE IF NOT EXISTS public.encuentro_asistentes (
  encuentro_id uuid NOT NULL REFERENCES public.encuentros(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  apuntado_en timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (encuentro_id, profile_id)
);
CREATE INDEX IF NOT EXISTS encuentro_asistentes_perfil ON public.encuentro_asistentes (profile_id);

-- ─── recursos de la ficha e insignia ──────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.organizacion_recursos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES public.organizaciones(profile_id) ON DELETE CASCADE,
  titulo text NOT NULL CHECK (char_length(titulo) BETWEEN 2 AND 100),
  url text NOT NULL CHECK (url ~ '^(https?://|tel:\+?[0-9 ]{3,20}$)'),
  orden int NOT NULL DEFAULT 0
);

ALTER TABLE public.organizacion_equipo ADD COLUMN IF NOT EXISTS en_perfil boolean NOT NULL DEFAULT false;

-- Todo lo nuevo se lee por funciones: ni con sesión ni sin ella se toca la tabla.
ALTER TABLE public.grupo_solicitudes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grupo_encuestas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grupo_votos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.encuentros ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.encuentro_asistentes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizacion_recursos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.grupo_solicitudes, public.grupo_encuestas, public.grupo_votos,
  public.encuentros, public.encuentro_asistentes, public.organizacion_recursos FROM anon, authenticated;

-- Un grupo con solicitud se ve en las listas, como uno abierto.
DO $$
BEGIN
  DROP POLICY IF EXISTS grupos_select ON public.grupos;
  CREATE POLICY grupos_select ON public.grupos FOR SELECT TO authenticated
    USING (es_dueno_grupo(id) OR (archivado_en IS NULL AND (abierto OR solicitud OR es_miembro_grupo(id))));
END
$$;

-- ─── crear y ajustar grupos ───────────────────────────────────────────────

-- La de 20261212 con dos parámetros más, con valor por defecto: las llamadas de
-- antes siguen valiendo.
DROP FUNCTION IF EXISTS public.crear_grupo(uuid, uuid, text, text, boolean);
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
  INSERT INTO grupo_miembros (grupo_id, profile_id, consentimiento_en)
  SELECT v_id, p, now() FROM (
    SELECT p_organizacion AS p
    UNION
    SELECT profile_id FROM organizacion_equipo WHERE organizacion_id = p_organizacion
  ) quien;

  RETURN v_id;
END;
$$;

-- Cómo se entra y qué se lee al llegar. Al abrir un grupo, las solicitudes
-- que hubiera se aceptan: ya no hace falta pedir nada.
CREATE OR REPLACE FUNCTION public.ajustes_grupo(p_grupo uuid, p_abierto boolean, p_solicitud boolean, p_bienvenida text)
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
    abierto = p_abierto,
    solicitud = NOT p_abierto AND p_solicitud,
    bienvenida = nullif(btrim(coalesce(p_bienvenida, '')), '')
  WHERE id = p_grupo;

  IF p_abierto THEN
    INSERT INTO grupo_miembros (grupo_id, profile_id, consentimiento_en)
    SELECT grupo_id, profile_id, consentimiento_en FROM grupo_solicitudes
     WHERE grupo_id = p_grupo AND rechazada_en IS NULL
    ON CONFLICT DO NOTHING;
    DELETE FROM grupo_solicitudes WHERE grupo_id = p_grupo AND rechazada_en IS NULL;
  END IF;
END;
$$;

-- ─── solicitudes ──────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.solicitar_entrada_grupo(p_grupo uuid)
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
  IF v_grupo.id IS NULL OR v_grupo.archivado_en IS NOT NULL OR NOT v_grupo.solicitud THEN
    RAISE EXCEPTION 'Este grupo no admite solicitudes';
  END IF;
  IF EXISTS (SELECT 1 FROM grupo_miembros WHERE grupo_id = p_grupo AND profile_id = v_uid) THEN
    RAISE EXCEPTION 'Ya estás en este grupo, o no puedes volver';
  END IF;
  IF EXISTS (SELECT 1 FROM grupo_solicitudes WHERE grupo_id = p_grupo AND profile_id = v_uid AND rechazada_en IS NOT NULL) THEN
    RAISE EXCEPTION 'La asociación no ha aceptado tu solicitud';
  END IF;

  INSERT INTO grupo_solicitudes (grupo_id, profile_id, consentimiento_en)
  VALUES (p_grupo, v_uid, now())
  ON CONFLICT DO NOTHING;

  IF FOUND THEN
    PERFORM encolar_correo(
      v_grupo.organizacion_id,
      'Solicitud nueva en un grupo de metoo',
      '<p>Alguien ha pedido entrar en el grupo <strong>' || replace(replace(v_grupo.nombre, '<', '&lt;'), '>', '&gt;')
        || '</strong>.</p><p><a href="https://www.metoonetwork.xyz/dashboard/grupos/' || p_grupo
        || '/miembros">Ver la solicitud →</a></p>',
      false
    );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.retirar_solicitud_grupo(p_grupo uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  DELETE FROM grupo_solicitudes WHERE grupo_id = p_grupo AND profile_id = auth.uid() AND rechazada_en IS NULL;
$$;

CREATE OR REPLACE FUNCTION public.solicitudes_de_grupo(p_grupo uuid)
RETURNS TABLE (profile_id uuid, alias text, creada_en timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT es_dueno_grupo(p_grupo) THEN
    RAISE EXCEPTION 'No puedes ver las solicitudes de este grupo';
  END IF;
  RETURN QUERY
    SELECT s.profile_id, p.alias, s.creada_en
      FROM grupo_solicitudes s JOIN profiles p ON p.id = s.profile_id
     WHERE s.grupo_id = p_grupo AND s.rechazada_en IS NULL AND p.deleted_at IS NULL
     ORDER BY s.creada_en;
END;
$$;

CREATE OR REPLACE FUNCTION public.responder_solicitud_grupo(p_grupo uuid, p_perfil uuid, p_aceptar boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_consentimiento timestamptz;
  v_nombre text;
BEGIN
  IF NOT es_dueno_grupo(p_grupo) THEN
    RAISE EXCEPTION 'No puedes responder solicitudes de este grupo';
  END IF;
  SELECT consentimiento_en INTO v_consentimiento FROM grupo_solicitudes
   WHERE grupo_id = p_grupo AND profile_id = p_perfil AND rechazada_en IS NULL;
  IF v_consentimiento IS NULL THEN
    RAISE EXCEPTION 'Esa solicitud ya no está';
  END IF;

  IF p_aceptar THEN
    INSERT INTO grupo_miembros (grupo_id, profile_id, consentimiento_en)
    VALUES (p_grupo, p_perfil, v_consentimiento)
    ON CONFLICT DO NOTHING;
    DELETE FROM grupo_solicitudes WHERE grupo_id = p_grupo AND profile_id = p_perfil;
    SELECT nombre INTO v_nombre FROM grupos WHERE id = p_grupo;
    -- El asunto no dice de qué va el grupo: se ve en la pantalla de bloqueo.
    PERFORM encolar_correo(
      p_perfil,
      'Ya puedes entrar en tu grupo de metoo',
      '<p>Te han aceptado en el grupo <strong>' || replace(replace(v_nombre, '<', '&lt;'), '>', '&gt;')
        || '</strong>.</p><p><a href="https://www.metoonetwork.xyz/dashboard/grupos/' || p_grupo || '">Entrar →</a></p>',
      true
    );
  ELSE
    UPDATE grupo_solicitudes SET rechazada_en = now() WHERE grupo_id = p_grupo AND profile_id = p_perfil;
  END IF;
END;
$$;

-- Con solicitud, el código de la invitación sigue sirviendo para entrar directo.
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
    RAISE EXCEPTION '%', CASE WHEN v_grupo.solicitud THEN 'En este grupo hay que pedir entrar' ELSE 'Este grupo es solo con invitación' END;
  END IF;

  IF EXISTS (SELECT 1 FROM grupo_miembros WHERE grupo_id = p_grupo AND profile_id = v_uid AND expulsado_en IS NOT NULL) THEN
    RAISE EXCEPTION 'No puedes volver a este grupo';
  END IF;

  INSERT INTO grupo_miembros (grupo_id, profile_id, consentimiento_en)
  VALUES (p_grupo, v_uid, now())
  ON CONFLICT (grupo_id, profile_id) DO NOTHING;
  DELETE FROM grupo_solicitudes WHERE grupo_id = p_grupo AND profile_id = v_uid;
END;
$$;

-- ─── aviso fijado ─────────────────────────────────────────────────────────

-- Con texto lo fija; sin texto lo quita. El correo no lleva el aviso (se ve en
-- la pantalla de bloqueo): solo que hay uno. Uno al día como mucho.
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
         AND NOT EXISTS (SELECT 1 FROM organizacion_equipo e WHERE e.organizacion_id = v_grupo.organizacion_id AND e.profile_id = gm.profile_id)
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

-- ─── aviso de riesgo ──────────────────────────────────────────────────────

-- Lo llama la app al enviar un mensaje que suena a riesgo (la detección es la
-- de lib/riesgo.ts). Solo quien lo escribió, solo recién escrito y una vez. A
-- la asociación y a su equipo, sin el texto.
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
  FOR q IN
    SELECT v_grupo.organizacion_id AS id
    UNION
    SELECT profile_id FROM organizacion_equipo WHERE organizacion_id = v_grupo.organizacion_id
  LOOP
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

-- ─── encuestas ────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.crear_encuesta_grupo(p_grupo uuid, p_pregunta text, p_opciones text[])
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_id uuid;
  v_opciones text[];
BEGIN
  IF NOT es_dueno_grupo(p_grupo) THEN
    RAISE EXCEPTION 'Solo quien lleva el grupo crea encuestas';
  END IF;
  SELECT array_agg(btrim(o)) INTO v_opciones FROM unnest(p_opciones) AS o WHERE btrim(o) <> '';
  IF coalesce(array_length(v_opciones, 1), 0) NOT BETWEEN 2 AND 6
     OR EXISTS (SELECT 1 FROM unnest(v_opciones) o WHERE char_length(o) > 80) THEN
    RAISE EXCEPTION 'Entre 2 y 6 opciones, de hasta 80 letras';
  END IF;
  INSERT INTO grupo_encuestas (grupo_id, pregunta, opciones, creada_por)
  VALUES (p_grupo, btrim(p_pregunta), v_opciones, auth.uid())
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.votar_encuesta(p_encuesta uuid, p_opcion integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE e grupo_encuestas%ROWTYPE;
BEGIN
  SELECT * INTO e FROM grupo_encuestas WHERE id = p_encuesta;
  IF e.id IS NULL OR NOT es_miembro_grupo(e.grupo_id) THEN
    RAISE EXCEPTION 'No puedes votar aquí';
  END IF;
  IF e.cerrada_en IS NOT NULL THEN
    RAISE EXCEPTION 'Esta encuesta ya está cerrada';
  END IF;
  IF p_opcion < 0 OR p_opcion >= array_length(e.opciones, 1) THEN
    RAISE EXCEPTION 'Esa opción no existe';
  END IF;
  INSERT INTO grupo_votos (encuesta_id, profile_id, opcion) VALUES (p_encuesta, auth.uid(), p_opcion)
  ON CONFLICT (encuesta_id, profile_id) DO UPDATE SET opcion = EXCLUDED.opcion;
END;
$$;

CREATE OR REPLACE FUNCTION public.cerrar_encuesta(p_encuesta uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_grupo uuid;
BEGIN
  SELECT grupo_id INTO v_grupo FROM grupo_encuestas WHERE id = p_encuesta;
  IF v_grupo IS NULL OR NOT es_dueno_grupo(v_grupo) THEN
    RAISE EXCEPTION 'No puedes cerrar esta encuesta';
  END IF;
  UPDATE grupo_encuestas SET cerrada_en = now() WHERE id = p_encuesta AND cerrada_en IS NULL;
END;
$$;

-- Los recuentos, nunca quién votó qué. `mi_voto` es solo el de quien pregunta.
CREATE OR REPLACE FUNCTION public.encuestas_de_grupo(p_grupo uuid)
RETURNS TABLE (id uuid, pregunta text, opciones text[], votos integer[], total integer, mi_voto integer, cerrada boolean, creada_en timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT (es_miembro_grupo(p_grupo) OR es_dueno_grupo(p_grupo)) THEN
    RETURN;
  END IF;
  RETURN QUERY
    SELECT e.id, e.pregunta, e.opciones,
           ARRAY(SELECT (SELECT count(*) FROM grupo_votos v WHERE v.encuesta_id = e.id AND v.opcion = i - 1)::int
                   FROM generate_subscripts(e.opciones, 1) AS i ORDER BY i),
           (SELECT count(*) FROM grupo_votos v WHERE v.encuesta_id = e.id)::int,
           (SELECT v.opcion::int FROM grupo_votos v WHERE v.encuesta_id = e.id AND v.profile_id = auth.uid()),
           e.cerrada_en IS NOT NULL,
           e.creada_en
      FROM grupo_encuestas e
     WHERE e.grupo_id = p_grupo
     ORDER BY e.cerrada_en IS NOT NULL, e.creada_en DESC
     LIMIT 10;
END;
$$;

-- ─── encuentros ───────────────────────────────────────────────────────────

-- Quién ve un encuentro: el de un grupo, sus miembros; el abierto, cualquiera
-- con cuenta. La asociación y su equipo, siempre.
CREATE OR REPLACE FUNCTION public.puede_ver_encuentro(p_encuentro uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM encuentros e JOIN organizaciones o ON o.profile_id = e.organizacion_id
     WHERE e.id = p_encuentro
       AND (es_de_organizacion(e.organizacion_id)
            OR (o.estado = 'aprobada'
                AND (e.grupo_id IS NULL OR es_miembro_grupo(e.grupo_id))))
  )
$$;

CREATE OR REPLACE FUNCTION public.crear_encuentro(
  p_organizacion uuid, p_grupo uuid, p_titulo text, p_descripcion text, p_empieza timestamptz,
  p_duracion integer, p_modalidad text, p_lugar text, p_plazas integer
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
    RAISE EXCEPTION 'Solo una asociación aprobada puede convocar encuentros';
  END IF;
  IF p_grupo IS NOT NULL AND NOT EXISTS (SELECT 1 FROM grupos WHERE id = p_grupo AND organizacion_id = p_organizacion AND archivado_en IS NULL) THEN
    RAISE EXCEPTION 'Ese grupo no es de la asociación';
  END IF;
  IF p_empieza < now() THEN
    RAISE EXCEPTION 'La fecha tiene que ser futura';
  END IF;
  INSERT INTO encuentros (organizacion_id, grupo_id, titulo, descripcion, empieza_en, duracion_min, modalidad, lugar, plazas, creado_por)
  VALUES (p_organizacion, p_grupo, btrim(p_titulo), nullif(btrim(coalesce(p_descripcion, '')), ''), p_empieza,
          coalesce(p_duracion, 60), p_modalidad, btrim(p_lugar), p_plazas, auth.uid())
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancelar_encuentro(p_encuentro uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  e encuentros%ROWTYPE;
  a record;
BEGIN
  SELECT * INTO e FROM encuentros WHERE id = p_encuentro;
  IF e.id IS NULL OR NOT es_de_organizacion(e.organizacion_id) THEN
    RAISE EXCEPTION 'No puedes cancelar este encuentro';
  END IF;
  IF e.cancelado_en IS NOT NULL THEN
    RETURN;
  END IF;
  UPDATE encuentros SET cancelado_en = now() WHERE id = p_encuentro;
  FOR a IN SELECT profile_id FROM encuentro_asistentes WHERE encuentro_id = p_encuentro LOOP
    PERFORM encolar_correo(
      a.profile_id,
      'Se ha cancelado un encuentro de metoo',
      '<p>Se ha cancelado <strong>' || replace(replace(e.titulo, '<', '&lt;'), '>', '&gt;') || '</strong>, al que estabas apuntado.</p>'
        || '<p><a href="https://www.metoonetwork.xyz/dashboard/encuentros">Ver otros encuentros →</a></p>',
      true
    );
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.apuntarse_encuentro(p_encuentro uuid)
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
  -- FOR UPDATE: dos personas apuntándose a la vez a la última plaza.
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
  IF e.plazas IS NOT NULL AND (SELECT count(*) FROM encuentro_asistentes WHERE encuentro_id = p_encuentro) >= e.plazas THEN
    RAISE EXCEPTION 'No quedan plazas';
  END IF;
  INSERT INTO encuentro_asistentes (encuentro_id, profile_id) VALUES (p_encuentro, auth.uid());
  PERFORM encolar_correo(
    auth.uid(),
    'Te has apuntado a un encuentro de metoo',
    '<p>Te has apuntado a <strong>' || replace(replace(e.titulo, '<', '&lt;'), '>', '&gt;') || '</strong>, el '
      || to_char(e.empieza_en AT TIME ZONE 'Europe/Madrid', 'DD/MM/YYYY "a las" HH24:MI') || '.</p>'
      || '<p><a href="https://www.metoonetwork.xyz/dashboard/encuentros/' || p_encuentro || '">Ver el lugar y quién va →</a></p>',
    true
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.desapuntarse_encuentro(p_encuentro uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  DELETE FROM encuentro_asistentes WHERE encuentro_id = p_encuentro AND profile_id = auth.uid();
$$;

-- La lista: los que puedes ver, de hoy en adelante (y los cancelados, para
-- que quien estaba apuntado se entere). Sin el lugar.
CREATE OR REPLACE FUNCTION public.encuentros_visibles()
RETURNS TABLE (
  id uuid, titulo text, descripcion text, empieza_en timestamptz, duracion_min integer, modalidad text,
  plazas integer, apuntados integer, me_apunte boolean, organizacion_id uuid, organizacion text,
  slug text, grupo_id uuid, grupo text, soy_dueno boolean, cancelado boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT e.id, e.titulo, e.descripcion, e.empieza_en, e.duracion_min, e.modalidad, e.plazas,
         (SELECT count(*) FROM encuentro_asistentes a WHERE a.encuentro_id = e.id)::int,
         EXISTS (SELECT 1 FROM encuentro_asistentes a WHERE a.encuentro_id = e.id AND a.profile_id = auth.uid()),
         e.organizacion_id, o.nombre, o.slug, e.grupo_id, g.nombre,
         es_de_organizacion(e.organizacion_id),
         e.cancelado_en IS NOT NULL
    FROM encuentros e
    JOIN organizaciones o ON o.profile_id = e.organizacion_id
    LEFT JOIN grupos g ON g.id = e.grupo_id
   WHERE auth.uid() IS NOT NULL
     AND e.empieza_en + make_interval(mins => e.duracion_min) > now()
     AND puede_ver_encuentro(e.id)
   ORDER BY e.empieza_en
$$;

-- Un encuentro: con el lugar y la lista de quién va solo para los apuntados y
-- la asociación.
CREATE OR REPLACE FUNCTION public.ficha_encuentro(p_encuentro uuid)
RETURNS TABLE (
  id uuid, titulo text, descripcion text, empieza_en timestamptz, duracion_min integer, modalidad text,
  plazas integer, apuntados integer, me_apunte boolean, organizacion_id uuid, organizacion text,
  slug text, grupo_id uuid, grupo text, soy_dueno boolean, cancelado boolean, lugar text, asistentes text[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT e.id, e.titulo, e.descripcion, e.empieza_en, e.duracion_min, e.modalidad, e.plazas,
         (SELECT count(*) FROM encuentro_asistentes a WHERE a.encuentro_id = e.id)::int,
         yo.profile_id IS NOT NULL,
         e.organizacion_id, o.nombre, o.slug, e.grupo_id, g.nombre,
         es_de_organizacion(e.organizacion_id),
         e.cancelado_en IS NOT NULL,
         CASE WHEN yo.profile_id IS NOT NULL OR es_de_organizacion(e.organizacion_id) THEN e.lugar END,
         CASE WHEN yo.profile_id IS NOT NULL OR es_de_organizacion(e.organizacion_id) THEN
           ARRAY(SELECT p.alias FROM encuentro_asistentes a JOIN profiles p ON p.id = a.profile_id
                  WHERE a.encuentro_id = e.id AND p.deleted_at IS NULL ORDER BY a.apuntado_en)
         END
    FROM encuentros e
    JOIN organizaciones o ON o.profile_id = e.organizacion_id
    LEFT JOIN grupos g ON g.id = e.grupo_id
    LEFT JOIN encuentro_asistentes yo ON yo.encuentro_id = e.id AND yo.profile_id = auth.uid()
   WHERE auth.uid() IS NOT NULL AND e.id = p_encuentro AND puede_ver_encuentro(e.id)
$$;

-- ─── recursos e insignia ──────────────────────────────────────────────────

-- Sustituye la lista entera: [{titulo, url}], como mucho 10.
CREATE OR REPLACE FUNCTION public.guardar_recursos(p_recursos jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM organizaciones WHERE profile_id = v_uid AND estado IN ('pendiente', 'aprobada')) THEN
    RAISE EXCEPTION 'Solo la cuenta de la asociación cambia sus recursos';
  END IF;
  IF jsonb_typeof(p_recursos) <> 'array' OR jsonb_array_length(p_recursos) > 10 THEN
    RAISE EXCEPTION 'Como mucho 10 recursos';
  END IF;
  DELETE FROM organizacion_recursos WHERE organizacion_id = v_uid;
  INSERT INTO organizacion_recursos (organizacion_id, titulo, url, orden)
  SELECT v_uid, btrim(r.value->>'titulo'), btrim(r.value->>'url'), r.ordinality::int
    FROM jsonb_array_elements(p_recursos) WITH ORDINALITY AS r;
END;
$$;

CREATE OR REPLACE FUNCTION public.mostrar_insignia(p_org uuid, p_mostrar boolean)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  UPDATE organizacion_equipo SET en_perfil = p_mostrar WHERE organizacion_id = p_org AND profile_id = auth.uid();
$$;

-- Las insignias que se ven en perfiles y tarjetas: solo las que cada persona
-- ha decidido enseñar, y de asociaciones aprobadas.
CREATE OR REPLACE FUNCTION public.insignias(p_perfiles uuid[])
RETURNS TABLE (profile_id uuid, nombre text, slug text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT e.profile_id, o.nombre, o.slug
    FROM organizacion_equipo e JOIN organizaciones o ON o.profile_id = e.organizacion_id
   WHERE auth.uid() IS NOT NULL AND e.profile_id = ANY (p_perfiles) AND e.en_perfil AND o.estado = 'aprobada'
$$;

-- ─── informe ──────────────────────────────────────────────────────────────

-- Cifras de los grupos y encuentros de la asociación, por mes. Sin nombres ni
-- alias: es lo que va a una memoria o a una subvención. La asociación y su
-- equipo no cuentan como participantes.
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
    SELECT p_org AS id UNION SELECT profile_id FROM organizacion_equipo WHERE organizacion_id = p_org
  ), sus_grupos AS (
    SELECT id, nombre, hashtag_id, archivado_en FROM grupos WHERE organizacion_id = p_org
  ), meses AS (
    SELECT generate_series(date_trunc('month', v_desde), date_trunc('month', v_hasta - interval '1 second'), interval '1 month') AS mes
  )
  SELECT jsonb_build_object(
    'grupos_activos', (SELECT count(*) FROM sus_grupos WHERE archivado_en IS NULL),
    'personas_ahora', (SELECT count(DISTINCT gm.profile_id) FROM grupo_miembros gm JOIN sus_grupos g ON g.id = gm.grupo_id
                        WHERE g.archivado_en IS NULL AND gm.expulsado_en IS NULL AND gm.profile_id NOT IN (SELECT id FROM quien_lleva)),
    'equipo', (SELECT count(*) FROM organizacion_equipo WHERE organizacion_id = p_org),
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

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'crear_grupo(uuid, uuid, text, text, boolean, boolean, text)',
    'ajustes_grupo(uuid, boolean, boolean, text)',
    'solicitar_entrada_grupo(uuid)',
    'retirar_solicitud_grupo(uuid)',
    'solicitudes_de_grupo(uuid)',
    'responder_solicitud_grupo(uuid, uuid, boolean)',
    'unirse_a_grupo(uuid, text)',
    'fijar_aviso_grupo(uuid, text, boolean)',
    'avisar_riesgo_grupo(bigint)',
    'crear_encuesta_grupo(uuid, text, text[])',
    'votar_encuesta(uuid, integer)',
    'cerrar_encuesta(uuid)',
    'encuestas_de_grupo(uuid)',
    'puede_ver_encuentro(uuid)',
    'crear_encuentro(uuid, uuid, text, text, timestamptz, integer, text, text, integer)',
    'cancelar_encuentro(uuid)',
    'apuntarse_encuentro(uuid)',
    'desapuntarse_encuentro(uuid)',
    'encuentros_visibles()',
    'ficha_encuentro(uuid)',
    'guardar_recursos(jsonb)',
    'mostrar_insignia(uuid, boolean)',
    'insignias(uuid[])',
    'informe_asociacion(uuid, date, date)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END
$$;

-- ─── lo que ya había, con lo nuevo ────────────────────────────────────────

-- grupos_visibles y ficha_grupo cambian de forma (devuelven más columnas):
-- hay que borrarlas antes de volver a crearlas.
DROP FUNCTION IF EXISTS public.grupos_visibles();
CREATE FUNCTION public.grupos_visibles()
RETURNS TABLE (
  id uuid,
  nombre text,
  descripcion text,
  abierto boolean,
  solicitud boolean,
  hashtag_id uuid,
  tema text,
  organizacion text,
  miembros bigint,
  soy_miembro boolean,
  soy_dueno boolean,
  pedida boolean,
  sin_leer boolean,
  ultimo_mensaje_en timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT
    g.id, g.nombre, g.descripcion, g.abierto, g.solicitud, g.hashtag_id, h.label, o.nombre,
    (SELECT count(*) FROM grupo_miembros x WHERE x.grupo_id = g.id AND x.expulsado_en IS NULL),
    yo.profile_id IS NOT NULL,
    es_dueno_grupo(g.id),
    EXISTS (SELECT 1 FROM grupo_solicitudes s WHERE s.grupo_id = g.id AND s.profile_id = auth.uid() AND s.rechazada_en IS NULL),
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
    AND (g.abierto OR g.solicitud OR yo.profile_id IS NOT NULL)
    AND NOT EXISTS (
      SELECT 1 FROM grupo_miembros fuera
       WHERE fuera.grupo_id = g.id AND fuera.profile_id = auth.uid() AND fuera.expulsado_en IS NOT NULL
    )
$$;

DROP FUNCTION IF EXISTS public.ficha_grupo(uuid, text);
CREATE FUNCTION public.ficha_grupo(p_grupo uuid, p_codigo text DEFAULT NULL)
RETURNS TABLE (
  id uuid,
  nombre text,
  descripcion text,
  abierto boolean,
  solicitud boolean,
  tema text,
  organizacion text,
  miembros bigint,
  invitacion_valida boolean,
  bienvenida text,
  pedida boolean,
  rechazada boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT
    g.id, g.nombre, g.descripcion, g.abierto, g.solicitud, h.label, o.nombre,
    (SELECT count(*) FROM grupo_miembros x WHERE x.grupo_id = g.id AND x.expulsado_en IS NULL),
    EXISTS (SELECT 1 FROM grupo_invitaciones i WHERE i.grupo_id = g.id AND i.codigo = p_codigo),
    g.bienvenida,
    EXISTS (SELECT 1 FROM grupo_solicitudes s WHERE s.grupo_id = g.id AND s.profile_id = auth.uid() AND s.rechazada_en IS NULL),
    EXISTS (SELECT 1 FROM grupo_solicitudes s WHERE s.grupo_id = g.id AND s.profile_id = auth.uid() AND s.rechazada_en IS NOT NULL)
  FROM grupos g
  JOIN hashtags h ON h.id = g.hashtag_id
  JOIN organizaciones o ON o.profile_id = g.organizacion_id
  WHERE auth.uid() IS NOT NULL
    AND g.id = p_grupo
    AND g.archivado_en IS NULL
    AND (g.abierto OR g.solicitud OR EXISTS (SELECT 1 FROM grupo_invitaciones i WHERE i.grupo_id = g.id AND i.codigo = p_codigo))
$$;

REVOKE ALL ON FUNCTION public.grupos_visibles() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ficha_grupo(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grupos_visibles() TO authenticated;
GRANT EXECUTE ON FUNCTION public.ficha_grupo(uuid, text) TO authenticated;

-- La ficha pública, con dos columnas más al final: los recursos y los
-- encuentros abiertos que vienen (sin el lugar).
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
  ), '[]'::json) AS encuentros
FROM organizaciones o
WHERE o.estado = 'aprobada' AND o.slug IS NOT NULL;

REVOKE ALL ON public.asociaciones_publicas FROM anon, authenticated;
GRANT SELECT ON public.asociaciones_publicas TO anon, authenticated;

-- ─── la baja ──────────────────────────────────────────────────────────────
-- Lo de 20261212 más lo nuevo: sus solicitudes, sus votos y sus plazas en
-- encuentros se van; lo que creó (encuestas, encuentros) se queda sin autor.
-- Si es una asociación, sus encuentros se cancelan y sus recursos se borran.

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
  DELETE FROM organizacion_equipo WHERE profile_id = v_uid;
  DELETE FROM organizacion_equipo WHERE organizacion_id = v_uid;
  DELETE FROM organizacion_invitaciones WHERE organizacion_id = v_uid;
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
