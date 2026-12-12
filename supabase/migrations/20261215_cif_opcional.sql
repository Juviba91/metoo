-- CIF opcional al dar de alta una asociación.
--
-- La columna `cif` ya admitía NULL (y su CHECK solo mira el formato si hay
-- valor). Lo que fallaba con NULL era el aviso por correo a moderación: al
-- concatenar con NULL el cuerpo entero salía NULL. Ahora dice «sin CIF».
--
-- Se puede ejecutar más de una vez sin efecto.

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
    v_uid, btrim(p_nombre), btrim(p_nombre_legal), nullif(upper(btrim(coalesce(p_cif, ''))), ''),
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
      || coalesce('CIF ' || replace(replace(nullif(upper(btrim(coalesce(p_cif, ''))), ''), '<', '&lt;'), '>', '&gt;'), 'sin CIF')
      || ') ha pedido darse de alta como asociación.</p>'
      || '<p><a href="https://www.metoonetwork.xyz/admin">Revisarla en el panel →</a></p>'
  );

  RETURN v_slug;
END;
$$;
