import { formatearMoneda } from "../utils/formato.js";
import {
  obtenerRutaImagenDesdeRaiz,
  obtenerRutaProyecto,
} from "../utils/rutas.js";

function escaparHtml(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalizarProductoTarjeta(producto) {
  const nombre = producto.nombre ?? producto.name ?? "Producto";
  const categoria = producto.categoria ?? producto.category ?? "";
  const precio = Number(producto.precio ?? producto.price ?? 0);
  const unidad = producto.unidadVenta ?? producto.unit ?? "";
  const imagenOriginal = producto.imagen ?? producto.image ?? "";

  return {
    id: producto.id,
    nombre: escaparHtml(nombre),
    categoria: escaparHtml(String(categoria).replace(/-/g, " ")),
    precio,
    unidad: escaparHtml(unidad),
    imagen: obtenerRutaImagenDesdeRaiz(imagenOriginal),
  };
}

export function crearTarjetaProducto(producto, _esPaginaSecundaria = false) {
  const item = normalizarProductoTarjeta(producto);
  const rutaDetalle = obtenerRutaDetalle(item.id);

  return `
    <article class="product-card" data-id="${escaparHtml(item.id)}">
      <div class="card-img-box">
        <span class="card-tag">${item.categoria}</span>
        <button type="button" class="card-wishlist" aria-label="Añadir a favoritos">
          <i class='bx bx-heart bx-sm'></i>
        </button>
        <a href="${rutaDetalle}" class="card-link-img" aria-label="Ver detalle de ${item.nombre}">
          <img src="${escaparHtml(item.imagen)}" alt="${item.nombre}" class="card-img" loading="lazy" decoding="async">
        </a>
      </div>
      <div class="card-meta">
        <span class="card-category">${item.categoria}</span>
        <span class="card-price">${formatearMoneda(item.precio)}</span>
      </div>
      <div class="card-row">
        <h3 class="card-title">
          <a href="${rutaDetalle}" class="card-title-link">${item.nombre}</a>
        </h3>
        <button type="button" class="card-add-btn" aria-label="Añadir al carrito">
          <i class='bx bx-plus-circle bx-md'></i>
          <i class='bx bxs-plus-circle bx-md add-click'></i>
        </button>
      </div>
      <span class="card-unit">${item.unidad}</span>
    </article>
  `;
}

function obtenerRutaDetalle(idProducto) {
  const urlDetalle = new URL(
    "pages/detalle-producto.html",
    obtenerRutaProyecto(),
  );
  urlDetalle.searchParams.set("id", String(idProducto));
  return urlDetalle.href;
}

export function vincularEventosTarjetas(contenedor, documento) {
  if (!contenedor || contenedor.dataset.eventosTarjetaAsignados) return;

  contenedor.addEventListener("click", (evento) => {
    if (manejarAgregarAlCarrito(evento, documento)) {
      return;
    }

    manejarFavorito(evento);
  });

  contenedor.dataset.eventosTarjetaAsignados = "true";
}

function manejarAgregarAlCarrito(evento, documento) {
  const botonAgregar = evento.target.closest(".card-add-btn");
  if (!botonAgregar) return false;

  evento.preventDefault();
  const tarjeta = botonAgregar.closest(".product-card");
  const idProducto = tarjeta?.dataset.id;

  if (idProducto) {
    documento.dispatchEvent(
      new CustomEvent("raices:agregar-carrito", {
        detail: { productoId: idProducto, cantidad: 1 },
      }),
    );
  }

  return true;
}

function manejarFavorito(evento) {
  const botonFavorito = evento.target.closest(".card-wishlist");
  if (!botonFavorito) return;

  evento.preventDefault();
  const icono = botonFavorito.querySelector("i");
  if (!icono) return;

  icono.classList.toggle("bx-heart");
  icono.classList.toggle("bxs-heart");
}
