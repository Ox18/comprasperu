# jb-comprasperu-egress

Worker con cron. Decide qué avisar a Telegram y edita los avisos vencidos.
- Reglas: descuento de tienda ≥ 30 %, bajada real según historial (`offer_price_stats`: bajo el mínimo de 60 días o ≥ 5 %
  bajo el habitual; sin historial se avisa como `sin_historial`), solo si baja ≥ 5 % respecto al último aviso.
- Reserva atómica en `t_offers.notified_*` (`UPDATE … RETURNING`): nunca dos avisos del mismo producto.
- Temas: «X% a Y% Descuento» 🔥; copias a «S/ X a S/ Y Precio» 💰 solo desde 70 %.
- Manda al grupo real desde el 2026-11-29 (`SEND_MODE` en `telegram`). En local, siempre con `--var SEND_MODE:dry-run`.
  Nunca mandar pruebas al grupo.
