-- Comprobación de permisos contra la base REAL, como lo ve la app.
--
-- Por qué existe: en diciembre de 2026 una migración quitó el permiso de una
-- función que usaba la vista pública de asociaciones. Con el usuario
-- administrador (el que usa el editor SQL, y el que usé en local) todo
-- funcionaba; con `anon` y `authenticated` la vista entera fallaba y las
-- asociaciones desaparecían de la portada sin ningún error visible, porque la
-- consulta devuelve «vacío» en vez de un fallo. Las pruebas del repo no lo ven:
-- usan una base simulada que no aplica permisos.
--
-- Cómo usarla: pegarla ENTERA en el editor SQL de Supabase (o por el conector)
-- DESPUÉS de aplicar una migración y ANTES de dar por bueno el despliegue.
-- Todo va dentro de una transacción que se deshace: no cambia nada. Si algo
-- falla, el error dice qué (`permisos: <qué>: <motivo>`). Si acaba con la fila
-- «todo bien», cada cosa que usa la app se puede leer con cada rol.
--
-- Al añadir una pantalla pública o una función que llame la app, añade su línea.

BEGIN;

-- Ayudante: ejecuta una sentencia con el rol que haya en ese momento y, si
-- falla, dice cuál era.
CREATE FUNCTION pg_temp.probar(que text, sentencia text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE sentencia;
EXCEPTION WHEN OTHERS THEN
  RAISE EXCEPTION 'permisos: % (rol %): %', que, current_user, SQLERRM;
END;
$$;

-- Una cuenta cualquiera de las reales, para las funciones que miran quién llama.
SELECT set_config('request.jwt.claim.sub', (SELECT id::text FROM public.profiles LIMIT 1), true);
SELECT set_config('request.jwt.claims',
  json_build_object('sub', (SELECT id::text FROM public.profiles LIMIT 1), 'role', 'authenticated')::text, true);

-- ─── sin sesión (portada, directorio, fichas, guías, encuentros públicos) ──
SET LOCAL ROLE anon;
SELECT pg_temp.probar('vista asociaciones_publicas', 'SELECT * FROM public.asociaciones_publicas LIMIT 1');
SELECT pg_temp.probar('vista guias_publicas', 'SELECT * FROM public.guias_publicas LIMIT 1');
SELECT pg_temp.probar('vista guias_temas', 'SELECT * FROM public.guias_temas LIMIT 1');
SELECT pg_temp.probar('voluntarios_por_tema()', 'SELECT * FROM public.voluntarios_por_tema()');
SELECT pg_temp.probar('contar_visita_asociacion', $$SELECT public.contar_visita_asociacion('no-existe', 'visita')$$);
RESET ROLE;

-- ─── con sesión (Inicio, Feed, Chats, Perfil, panel de asociación) ─────────
SET LOCAL ROLE authenticated;
SELECT pg_temp.probar('vista asociaciones_publicas', 'SELECT * FROM public.asociaciones_publicas LIMIT 1');
SELECT pg_temp.probar('vista guias_publicas', 'SELECT * FROM public.guias_publicas LIMIT 1');
SELECT pg_temp.probar('vista guias_temas', 'SELECT * FROM public.guias_temas LIMIT 1');
SELECT pg_temp.probar('voluntarios_por_tema()', 'SELECT * FROM public.voluntarios_por_tema()');
SELECT pg_temp.probar('temas_con_actividad()', 'SELECT * FROM public.temas_con_actividad()');
SELECT pg_temp.probar('encuentros_visibles()', 'SELECT * FROM public.encuentros_visibles()');
SELECT pg_temp.probar('he_escrito_guia()', 'SELECT public.he_escrito_guia()');
SELECT pg_temp.probar('get_unread_count()', $$SELECT public.get_unread_count(current_setting('request.jwt.claim.sub')::uuid)$$);
SELECT pg_temp.probar('mi_puesto_espera()', $$SELECT public.mi_puesto_espera('00000000-0000-0000-0000-000000000000')$$);
SELECT pg_temp.probar('profiles', 'SELECT id, alias, role FROM public.profiles LIMIT 1');
SELECT pg_temp.probar('connections', 'SELECT id, status FROM public.connections LIMIT 1');
SELECT pg_temp.probar('hashtags', 'SELECT id, slug, label FROM public.hashtags LIMIT 1');
SELECT pg_temp.probar('posts', 'SELECT id, content, imagen_url FROM public.posts LIMIT 1');
SELECT pg_temp.probar('organizaciones', 'SELECT profile_id, nombre, logo_url FROM public.organizaciones LIMIT 1');
SELECT pg_temp.probar('mensajes_equipo', 'SELECT id FROM public.mensajes_equipo LIMIT 1');
RESET ROLE;

-- Lo que NO debe poder leerse: si esto deja de fallar, se ha abierto de más.
SET LOCAL ROLE anon;
DO $$
BEGIN
  BEGIN
    PERFORM 1 FROM public.asociacion_visitas LIMIT 1;
    RAISE EXCEPTION 'permisos: anon puede leer asociacion_visitas (no debería)';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM 1 FROM public.guia_respuestas LIMIT 1;
    RAISE EXCEPTION 'permisos: anon puede leer guia_respuestas (no debería: lleva el autor)';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$$;
RESET ROLE;

ROLLBACK;

-- Si has llegado aquí sin error, todo está como debe.
SELECT 'todo bien' AS permisos;
