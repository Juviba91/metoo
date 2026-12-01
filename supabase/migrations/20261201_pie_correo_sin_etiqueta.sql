-- El pie de los correos deja de decir «Apoyo de quien ya pasó por lo mismo»,
-- como ya no lo dice la portada. Se queda el enlace a los ajustes de avisos y
-- el 112. Es la misma plantilla de supabase/functions/_shared/email.ts.
--
-- Solo redefine la función: encolar_correo y encolar_correo_a ya la usan.
-- Se puede ejecutar más de una vez sin efecto.

CREATE OR REPLACE FUNCTION public.plantilla_correo(p_html text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_html LIKE '%<!-- metoo-plantilla -->%' THEN p_html
    ELSE '<!-- metoo-plantilla -->'
      || '<div style="background:#faf7f5;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif"><style>a{color:#a85a34}</style><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #efe9e5;border-radius:14px"><tr><td style="padding:28px 28px 8px"><p style="margin:0 0 20px;font-size:20px;font-weight:700;color:#0a0a0a">metoo<span style="color:#a85a34">.</span></p><div style="font-size:15px;line-height:1.6;color:#262626">'
      || p_html
      || '</div></td></tr><tr><td style="padding:16px 28px 24px;border-top:1px solid #f3eeea;font-size:12px;line-height:1.5;color:#8a8a8a"><a href="https://www.metoonetwork.xyz/dashboard/ajustes" style="color:#8a8a8a">Ajustes de avisos</a><br>En una emergencia, llama al 112.</td></tr></table></div>'
  END
$$;

REVOKE ALL ON FUNCTION public.plantilla_correo(text) FROM PUBLIC, anon, authenticated;
