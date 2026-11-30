# jb-comprasperu-summary

Worker con cron cada hora. Publica el top de esa hora en el tema «Resumen del día»: una imagen con todo el top (la arma
la API de tiendas, `/resumen/imagen`) y luego el texto. El corte se guarda en `t_job_state` ('summary'). Lo que sale
queda marcado en `t_offers.summarized_at/summarized_price` y no se repite salvo que baje ≥ 5 %.
- `SEND_MODE` queda en `dry-run` hasta el «arranca». Nunca mandar pruebas al grupo.
