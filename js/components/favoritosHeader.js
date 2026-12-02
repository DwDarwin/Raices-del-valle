import {
  EVENTO_FAVORITOS_ACTUALIZADOS,
  PREFIJO_CLAVE_FAVORITOS,
  obtenerCantidadFavoritos,
} from "../storage/favoritosStorage.js";

export function inicializarFavoritosHeader(documento = document) {
  const botonFavoritos = documento.getElementById("botonFavoritos");
  const contador = documento.getElementById("contadorFavoritos");

  if (!botonFavoritos || !contador) return;

  const esPaginaFavoritos = window.location.pathname
    .toLowerCase()
    .replace(/\.html$/i, "")
    .endsWith("/pages/favoritos");

  const icono = botonFavoritos.querySelector("i");

  function actualizarBadge() {
    const cantidad = obtenerCantidadFavoritos();
    contador.textContent = cantidad > 99 ? "99+" : String(cantidad);
    contador.hidden = cantidad === 0;

    botonFavoritos.classList.toggle("active", esPaginaFavoritos);
    botonFavoritos.setAttribute(
      "aria-label",
      `Ver mis favoritos (${cantidad})`,
    );

    if (icono) {
      icono.className = esPaginaFavoritos
        ? "bx bxs-heart bx-sm"
        : "bx bx-heart bx-sm";
    }
  }

  documento.addEventListener(EVENTO_FAVORITOS_ACTUALIZADOS, actualizarBadge);

  window.addEventListener("storage", (evento) => {
    if (evento.key && evento.key.startsWith(PREFIJO_CLAVE_FAVORITOS)) {
      actualizarBadge();
    }
  });

  actualizarBadge();
}
