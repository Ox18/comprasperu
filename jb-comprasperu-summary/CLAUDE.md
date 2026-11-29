# jb-comprasperu-summary

Worker con cron (9, 13, 18 y 22 h de Lima). Publica el top del día en el tema «Resumen del día»: álbum con fotos
(`sendMediaGroup`) y luego el texto. El corte se guarda en `t_job_state` ('summary').
- `SEND_MODE` queda en `dry-run` hasta el «arranca». Nunca mandar pruebas al grupo.
