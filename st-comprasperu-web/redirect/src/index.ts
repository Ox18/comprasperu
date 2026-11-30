// Redirige la dirección vieja (compras-peru.wdelgadoalama.workers.dev) a la web en Pages.
const DESTINO = "https://compras-peru.pages.dev/#/";

export default {
  fetch(): Response {
    return Response.redirect(DESTINO, 302);
  },
};
