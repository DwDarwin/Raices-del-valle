import {
  subirImagenCloudinary,
  validarArchivoImagen,
} from "../../services/cloudinary.js";
import { el } from "./adminDomUtils.js";

let imagenActual = "";
let subiendoImagen = false;
let urlTemporalPreview = null;

function liberarUrlTemporal() {
  if (urlTemporalPreview) {
    URL.revokeObjectURL(urlTemporalPreview);
    urlTemporalPreview = null;
  }
}

function mostrarEstadoSubida(mensaje, tipo = "info") {
  const estadoEl = el("estado-imagen");
  if (!estadoEl) return;

  if (!mensaje) {
    estadoEl.textContent = "";
    estadoEl.className = "photo__status";
    estadoEl.hidden = true;
    return;
  }

  estadoEl.textContent = mensaje;
  estadoEl.className = `photo__status photo__status--${tipo}`;
  estadoEl.hidden = false;
}

function mostrarErrorImagen(mensaje) {
  const errorEl = el("err-imagen");
  if (errorEl) {
    errorEl.textContent = mensaje || "";
  }
}

function renderizarVistaPrevia(urlImagen) {
  const contenedorPreview = el("photo-preview");
  if (!contenedorPreview) return;

  contenedorPreview.replaceChildren();

  if (!urlImagen) {
    contenedorPreview.textContent = "Sin foto";
    return;
  }

  const img = document.createElement("img");
  img.src = urlImagen;
  img.alt = "Vista previa del producto";
  img.addEventListener(
    "error",
    () => {
      contenedorPreview.textContent = "No se pudo cargar la imagen";
      if (imagenActual === urlImagen) {
        imagenActual = "";
      }
    },
    { once: true },
  );

  contenedorPreview.append(img);
}

function cambiarModoImagen(modo) {
  const esArchivo = modo === "archivo";
  const panelUrl = el("panel-imagen-url");
  const panelArchivo = el("panel-imagen-archivo");

  if (panelUrl) panelUrl.hidden = esArchivo;
  if (panelArchivo) panelArchivo.hidden = !esArchivo;

  document.querySelectorAll("[data-modo-imagen]").forEach((boton) => {
    const activo = boton.dataset.modoImagen === modo;
    boton.classList.toggle("is-active", activo);
    boton.setAttribute("aria-pressed", String(activo));
  });

  mostrarErrorImagen("");
}

function manejarCambioUrl() {
  const campoUrl = el("f-imagen");
  const url = campoUrl ? campoUrl.value.trim() : "";

  mostrarErrorImagen("");
  mostrarEstadoSubida("");
  liberarUrlTemporal();

  if (!url) {
    imagenActual = "";
    renderizarVistaPrevia("");
    return;
  }

  try {
    const urlValidada = new URL(url);
    if (!["http:", "https:"].includes(urlValidada.protocol)) {
      throw new Error();
    }

    imagenActual = url;
    renderizarVistaPrevia(url);
  } catch {
    imagenActual = "";
    renderizarVistaPrevia("");
    mostrarErrorImagen("Debes colocar una URL válida (http o https).");
  }
}

async function manejarSubidaArchivo() {
  const inputArchivo = el("f-imagen-archivo");
  const archivo = inputArchivo?.files?.[0];
  if (!archivo) return;

  mostrarErrorImagen("");
  mostrarEstadoSubida("");

  const errorValidacion = validarArchivoImagen(archivo);
  if (errorValidacion) {
    mostrarErrorImagen(errorValidacion);
    inputArchivo.value = "";
    return;
  }

  liberarUrlTemporal();
  urlTemporalPreview = URL.createObjectURL(archivo);
  renderizarVistaPrevia(urlTemporalPreview);

  const botonGuardar = el("submit-btn");
  subiendoImagen = true;
  if (botonGuardar) botonGuardar.disabled = true;
  mostrarEstadoSubida("Subiendo imagen a Cloudinary…", "loading");

  try {
    const urlSegura = await subirImagenCloudinary(archivo);
    imagenActual = urlSegura;

    const campoUrl = el("f-imagen");
    if (campoUrl) {
      campoUrl.value = urlSegura;
    }

    liberarUrlTemporal();
    renderizarVistaPrevia(urlSegura);
    mostrarEstadoSubida("Imagen subida y lista para guardar.", "success");
  } catch (error) {
    liberarUrlTemporal();
    renderizarVistaPrevia(imagenActual);
    mostrarEstadoSubida("");
    mostrarErrorImagen(
      error.message || "No fue posible subir la imagen a Cloudinary.",
    );
    inputArchivo.value = "";
  } finally {
    subiendoImagen = false;
    if (botonGuardar) botonGuardar.disabled = false;
  }
}

export function establecerImagenProducto(url = "") {
  const urlLimpia = String(url || "").trim();
  liberarUrlTemporal();
  imagenActual = urlLimpia;
  subiendoImagen = false;

  const campoUrl = el("f-imagen");
  const campoArchivo = el("f-imagen-archivo");
  if (campoUrl) campoUrl.value = urlLimpia;
  if (campoArchivo) campoArchivo.value = "";

  cambiarModoImagen("url");
  mostrarEstadoSubida("");
  mostrarErrorImagen("");
  renderizarVistaPrevia(urlLimpia);
}

export function obtenerImagenProducto() {
  return imagenActual;
}

export function estaSubiendoImagen() {
  return subiendoImagen;
}

export function inicializarSelectorImagenProducto() {
  document.querySelectorAll("[data-modo-imagen]").forEach((boton) => {
    boton.addEventListener("click", () => {
      cambiarModoImagen(boton.dataset.modoImagen);
    });
  });

  el("f-imagen")?.addEventListener("input", manejarCambioUrl);
  el("f-imagen-archivo")?.addEventListener("change", manejarSubidaArchivo);
}
