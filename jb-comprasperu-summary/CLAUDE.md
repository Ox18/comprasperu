# jb-comprasperu-summary

Worker con cron (9, 13, 18 y 22 h de Lima). Publica el top del día en el tema «Resumen del día»: álbum con fotos
(`sendMediaGroup`) y luego el texto. El corte se guarda en `t_job_state` ('summary').
- Manda al grupo real desde el 2026-11-29 (`SEND_MODE` en `telegram`). En local, siempre con `--var SEND_MODE:dry-run`.
  Nunca mandar pruebas al grupo.
