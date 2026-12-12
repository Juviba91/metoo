-- Quien acompaña también puede abrir la conversación.
--
-- Hasta ahora la abría siempre quien busca apoyo y el voluntario la aceptaba.
-- Ahora cualquiera de los dos puede pedirla, y la acepta o rechaza la OTRA
-- persona: un voluntario no puede abrir un chat con alguien que no quiere
-- hablar, y quien busca apoyo sigue decidiendo.
--
-- `seeker_id` y `volunteer_id` siguen siendo el lado de cada uno EN esa
-- conversación (no cambia nada de lo que ya dependía de ellos). Lo único nuevo
-- es quién la abrió: `abre_voluntario`. Quien responde es siempre la otra
-- parte. Las filas existentes las abrió quien busca (default false).
--
-- Se puede ejecutar más de una vez sin efecto.

ALTER TABLE public.connections
  ADD COLUMN IF NOT EXISTS abre_voluntario boolean NOT NULL DEFAULT false;

-- Crear la solicitud: la crea quien la abre, en su lado.
DROP POLICY IF EXISTS conn_insert ON public.connections;
CREATE POLICY conn_insert ON public.connections
  FOR INSERT TO authenticated
  WITH CHECK (
    ((select auth.uid()) = seeker_id AND NOT abre_voluntario)
    OR ((select auth.uid()) = volunteer_id AND abre_voluntario)
  );

-- Aceptar o rechazar: solo quien la recibe (la otra parte de quien la abrió).
ALTER POLICY conn_update ON public.connections
  USING ((select auth.uid()) = CASE WHEN abre_voluntario THEN seeker_id ELSE volunteer_id END)
  WITH CHECK ((select auth.uid()) = CASE WHEN abre_voluntario THEN seeker_id ELSE volunteer_id END);

-- El punto rojo de «solicitudes por contestar»: las que me han hecho a mí, sea
-- yo quien busca o quien acompaña.
CREATE OR REPLACE FUNCTION public.get_pending_count()
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT count(*)::int FROM connections c
    JOIN profiles o ON o.id = CASE WHEN c.abre_voluntario THEN c.volunteer_id ELSE c.seeker_id END
   WHERE (select auth.uid()) = CASE WHEN c.abre_voluntario THEN c.seeker_id ELSE c.volunteer_id END
     AND c.status = 'pending'
     AND o.deleted_at IS NULL
     AND NOT EXISTS (
       SELECT 1 FROM blocks b
        WHERE (b.blocker_id = (select auth.uid()) AND b.blocked_id = o.id)
           OR (b.blocker_id = o.id AND b.blocked_id = (select auth.uid())))
$$;
