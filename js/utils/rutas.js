export function obtenerRutaProyecto() {
  return new URL("../../", import.meta.url);
}

function normalizarPathname(pathname) {
  return (
    String(pathname || "/")
      .replace(/\/index\.html$/i, "/")
      .replace(/\.html$/i, "")
      .replace(/\/+$/, "") || "/"
  );
}

export function marcarEnlaceActivoNavegacion(documento) {
  const rutaActual = normalizarPathname(window.location.pathname);
  const esDetalleProducto = rutaActual
    .toLowerCase()
    .endsWith("/pages/detalle-producto");

  documento.querySelectorAll(".nav-links a[data-ruta]").forEach((enlace) => {
    if (enlace.classList.contains("profile-btn")) return;

    const rutaEnlace = normalizarPathname(new URL(enlace.href).pathname);
    const activo =
      rutaActual === rutaEnlace ||
      (esDetalleProducto && enlace.dataset.ruta === "pages/mercado.html");

    enlace.classList.toggle("active", activo);
    if (activo) {
      enlace.setAttribute("aria-current", "page");
    } else {
      enlace.removeAttribute("aria-current");
    }
  });
}

export function configurarRutasNavegacion(documento) {
  const raizProyecto = obtenerRutaProyecto();

  documento.querySelectorAll("[data-ruta]").forEach((enlace) => {
    enlace.href = new URL(enlace.dataset.ruta, raizProyecto).href;
  });

  marcarEnlaceActivoNavegacion(documento);
}

export function obtenerRutaImagenDesdeRaiz(rutaImagen) {
  if (!rutaImagen) return "";

  if (
    rutaImagen.startsWith("data:") ||
    rutaImagen.startsWith("blob:") ||
    rutaImagen.startsWith("http://") ||
    rutaImagen.startsWith("https://")
  ) {
    return rutaImagen;
  }

  const rutaNormalizada = rutaImagen.replace(/^(\.\.\/|\.\/|\/)+/, "");
  return new URL(rutaNormalizada, obtenerRutaProyecto()).href;
}
