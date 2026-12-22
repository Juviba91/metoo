-- Un empujón amable al tercer día para quien busca apoyo y no ha escrito a nadie.
--
-- Hoy: «avisar_buscadores» sale los miércoles, así que quien se registra el
-- jueves espera casi una semana a que le digan que hay alguien en su tema. Para
-- quien está en un mal momento, esa semana es larga. Esto lo adelanta: a los 3
-- días de registrarse, si no ha hablado con nadie y hay voluntarios en su tema.
--
-- No duplica el semanal: al enviarlo se anota `ultimo_aviso_buscador_at`, y
-- `avisar_buscadores` no escribe a quien tiene un aviso de los últimos 14 días.
--
-- Solo para las cuentas creadas desde el 22/12/2026 (la fecha de esta
-- migración): quien ya estaba no recibe de golpe un correo que no esperaba.
-- Sin nombres (el correo se ve en la pantalla de bloqueo); respeta «avisos por
-- correo» de Ajustes. Los voluntarios ya tienen su resumen semanal.
--
-- Y una función pequeña para la invitación a escribir una guía: `guia_respuestas`
-- no se puede leer desde la app (las guías salen por una vista sin autor), así
-- que «¿he escrito ya alguna?» se contesta aquí, solo para uno mismo.
--
-- Se puede ejecutar más de una vez sin efecto.

CREATE OR REPLACE FUNCTION public.empujon_tercer_dia()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v record;
  v_enviados integer := 0;
BEGIN
  FOR v IN
    SELECT pp.seeker_id,
           (array_agg(h.label ORDER BY h.label))[1] AS tema,
           (array_agg(h.slug ORDER BY h.label))[1] AS slug,
           count(DISTINCT pp.volunteer_id) AS personas,
           count(DISTINCT pp.hashtag_id) AS temas
      FROM parejas_posibles() pp
      JOIN hashtags h ON h.id = pp.hashtag_id
      JOIN profiles s ON s.id = pp.seeker_id
     WHERE s.created_at >= timestamptz '2026-12-22 00:00:00+00'
       AND s.created_at <= now() - interval '3 days'
       AND s.created_at > now() - interval '14 days'
       AND s.ultimo_aviso_buscador_at IS NULL
       -- Ni una conversación, ni pedida ni recibida, en ningún estado.
       AND NOT EXISTS (SELECT 1 FROM connections c WHERE c.seeker_id = s.id OR c.volunteer_id = s.id)
     GROUP BY pp.seeker_id
  LOOP
    BEGIN
      IF encolar_correo(
        v.seeker_id,
        'Hay alguien en metoo que quizá te pueda escuchar',
        '<p>Hola,</p>'
          || '<p>Hace unos días te registraste en metoo. Por si te sirve: hay '
          || CASE WHEN v.personas = 1 THEN 'una persona que vivió' ELSE v.personas || ' personas que vivieron' END
          || ' <strong>#' || escapar_html(v.tema) || '</strong>'
          || CASE WHEN v.temas > 1 THEN ' (y otros de tus temas)' ELSE '' END
          || ' y ' || CASE WHEN v.personas = 1 THEN 'está disponible' ELSE 'están disponibles' END
          || ' para acompañarte.</p>'
          || '<p>No hace falta saber qué decir: con un «hola» basta, y no tienes que contar nada '
          || 'que no quieras. Si prefieres no hablar con nadie todavía, no pasa nada.</p>'
          || '<p><a href="https://www.metoonetwork.xyz/dashboard?tema=' || v.slug || '">Ver quién es →</a></p>'
          || '<p style="color:#888;font-size:12px">Si estás en una situación de riesgo, llama al 024 '
          || '(gratis, 24 horas) o al 112. Puedes desactivar estos correos en Ajustes.</p>',
        true
      ) THEN
        UPDATE profiles SET ultimo_aviso_buscador_at = now() WHERE id = v.seeker_id;
        v_enviados := v_enviados + 1;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'empujon_tercer_dia: %', SQLERRM;
    END;
  END LOOP;

  RETURN v_enviados;
END;
$$;

REVOKE ALL ON FUNCTION public.empujon_tercer_dia() FROM PUBLIC, anon, authenticated;

-- Una vez al día, a media mañana (hora UTC; en España, una o dos más).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule('empujon-tercer-dia', '41 9 * * *', 'SELECT public.empujon_tercer_dia()');
  END IF;
END
$$;

-- ─── ¿he escrito ya alguna guía? ──────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.he_escrito_guia()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (SELECT 1 FROM guia_respuestas WHERE autor_id = auth.uid())
$$;

REVOKE ALL ON FUNCTION public.he_escrito_guia() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.he_escrito_guia() TO authenticated;
