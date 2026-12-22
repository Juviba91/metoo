-- El historial de las tareas programadas no se borraba nunca.
--
-- pg_cron apunta cada ejecución en cron.job_run_details y no limpia nada. Con
-- una tarea cada cinco minutos son ~300 filas al día: en cuatro meses, 34.553
-- filas y 5,5 MB de los 22 que ocupa toda la base.
--
-- Se queda el último mes, de sobra para ver si algo falla. Va de madrugada, con
-- las demás limpiezas. Repetible: cron.schedule con el mismo nombre actualiza la tarea.
SELECT cron.schedule(
  'purgar-historial-cron',
  '53 3 * * *',
  $$DELETE FROM cron.job_run_details WHERE start_time < now() - interval '30 days'$$
);
