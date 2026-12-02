import { formatearMoneda } from "../utils/formato.js";
import {
  CLAVE_CARRITO,
  EVENTO_CARRITO_ACTUALIZADO,
  obtenerCarrito,
} from "../storage/carritoStorage.js";
import {
  EVENTO_FAVORITOS_ACTUALIZADOS,
  PREFIJO_CLAVE_FAVORITOS,
  alternarFavorito,
  esFavorito,
} from "../storage/favoritosStorage.js";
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

function obtenerCantidadEnCarritoPorId(idProducto) {
  const item = obtenerCarrito().find(
    (producto) => String(producto.id) === String(idProducto),
  );
  return item ? Math.max(0, Math.floor(Number(item.cantidad) || 0)) : 0;
}

function formatearTextoStock(stockRestante) {
  if (stockRestante <= 0) return "Sin stock";
  return `${stockRestante} ${stockRestante === 1 ? "disponible" : "disponibles"}`;
}

function normalizarProductoTarjeta(producto) {
  const nombre = producto.nombre ?? producto.name ?? "Producto";
  const categoria = producto.categoria ?? producto.category ?? "";
  const precio = Number(producto.precio ?? producto.price ?? 0);
  const unidad = producto.unidadVenta ?? producto.unit ?? "";
  const imagenOriginal = producto.imagen ?? producto.image ?? "";
  const stockBruto = producto.stock ?? producto.inventario;
  const stockTotal =
    stockBruto !== undefined && stockBruto !== null && stockBruto !== ""
      ? Math.max(0, Math.floor(Number(stockBruto) || 0))
      : null;

  return {
    id: producto.id,
    nombre: escaparHtml(nombre),
    categoria: escaparHtml(String(categoria).replace(/-/g, " ")),
    precio,
    unidad: escaparHtml(unidad),
    imagen: obtenerRutaImagenDesdeRaiz(imagenOriginal),
    stockTotal,
  };
}

export function crearTarjetaProducto(producto, _esPaginaSecundaria = false) {
  const item = normalizarProductoTarjeta(producto);
  const rutaDetalle = obtenerRutaDetalle(item.id);
  const enCarrito = obtenerCantidadEnCarritoPorId(item.id);
  const stockRestante =
    item.stockTotal !== null ? Math.max(0, item.stockTotal - enCarrito) : null;
  const sinStock = stockRestante !== null && stockRestante <= 0;
  const favoritoActivo = esFavorito(item.id);

  const atributoStock =
    item.stockTotal !== null ? ` data-stock="${item.stockTotal}"` : "";
  const claseAgotado = sinStock ? " product-card--agotado" : "";
  const etiquetaStock =
    stockRestante !== null
      ? `<span class="card-stock">${formatearTextoStock(stockRestante)}</span>`
      : "";

  return `
    <article class="product-card${claseAgotado}" data-id="${escaparHtml(item.id)}" data-precio="${item.precio}"${atributoStock}>
      <div class="card-img-box">
        <span class="card-tag">${sinStock ? "Sin stock" : item.categoria}</span>
        <button type="button" class="card-wishlist${favoritoActivo ? " is-favorito" : ""}" aria-label="${favoritoActivo ? "Quitar de favoritos" : "Añadir a favoritos"}" aria-pressed="${favoritoActivo}">
          <i class='bx ${favoritoActivo ? "bxs-heart" : "bx-heart"} bx-sm'></i>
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
        <button type="button" class="card-add-btn" aria-label="${sinStock ? "Sin stock disponible" : "Añadir al carrito"}"${sinStock ? " disabled" : ""}>
          <i class='bx bx-plus-circle bx-md'></i>
          <i class='bx bxs-plus-circle bx-md add-click'></i>
        </button>
      </div>
      <div class="card-footer">
        <span class="card-unit">${item.unidad}</span>
        ${etiquetaStock}
      </div>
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

export function sincronizarStockTarjetas(contenedor) {
  if (!contenedor) return;

  const carrito = obtenerCarrito();
  const cantidadesPorId = new Map(
    carrito.map((item) => [
      String(item.id),
      Math.max(0, Math.floor(Number(item.cantidad) || 0)),
    ]),
  );

  contenedor.querySelectorAll(".product-card[data-stock]").forEach((tarjeta) => {
    const id = tarjeta.dataset.id;
    const stockTotal = Math.max(0, Math.floor(Number(tarjeta.dataset.stock) || 0));
    const enCarrito = cantidadesPorId.get(String(id)) || 0;
    const stockRestante = Math.max(0, stockTotal - enCarrito);
    const sinStock = stockRestante <= 0;

    tarjeta.classList.toggle("product-card--agotado", sinStock);

    const stockEl = tarjeta.querySelector(".card-stock");
    if (stockEl) {
      stockEl.textContent = formatearTextoStock(stockRestante);
    }

    const tagEl = tarjeta.querySelector(".card-tag");
    const categoriaEl = tarjeta.querySelector(".card-category");
    if (tagEl && categoriaEl) {
      tagEl.textContent = sinStock ? "Sin stock" : categoriaEl.textContent;
    }

    const botonAgregar = tarjeta.querySelector(".card-add-btn");
    if (botonAgregar) {
      botonAgregar.disabled = sinStock;
      botonAgregar.setAttribute(
        "aria-label",
        sinStock ? "Sin stock disponible" : "Añadir al carrito",
      );
    }
  });
}

export function sincronizarFavoritosTarjetas(contenedor) {
  if (!contenedor) return;

  contenedor.querySelectorAll(".product-card[data-id]").forEach((tarjeta) => {
    const id = tarjeta.dataset.id;
    const activo = esFavorito(id);
    const boton = tarjeta.querySelector(".card-wishlist");
    const icono = boton?.querySelector("i");

    if (!boton || !icono) return;

    boton.classList.toggle("is-favorito", activo);
    boton.setAttribute("aria-pressed", String(activo));
    boton.setAttribute(
      "aria-label",
      activo ? "Quitar de favoritos" : "Añadir a favoritos",
    );
    icono.classList.toggle("bxs-heart", activo);
    icono.classList.toggle("bx-heart", !activo);
  });
}

export function vincularEventosTarjetas(contenedor, documento) {
  if (!contenedor) return;

  sincronizarStockTarjetas(contenedor);
  sincronizarFavoritosTarjetas(contenedor);

  if (contenedor.dataset.eventosTarjetaAsignados) return;

  contenedor.addEventListener("click", (evento) => {
    if (manejarAgregarAlCarrito(evento, documento)) {
      return;
    }

    manejarFavorito(evento);
  });

  documento.addEventListener(EVENTO_CARRITO_ACTUALIZADO, () => {
    sincronizarStockTarjetas(contenedor);
  });

  documento.addEventListener(EVENTO_FAVORITOS_ACTUALIZADOS, () => {
    sincronizarFavoritosTarjetas(contenedor);
  });

  window.addEventListener("storage", (evento) => {
    if (evento.key === CLAVE_CARRITO) {
      sincronizarStockTarjetas(contenedor);
    }
    if (evento.key && evento.key.startsWith(PREFIJO_CLAVE_FAVORITOS)) {
      sincronizarFavoritosTarjetas(contenedor);
    }
  });

  contenedor.dataset.eventosTarjetaAsignados = "true";
}

function manejarAgregarAlCarrito(evento, documento) {
  const botonAgregar = evento.target.closest(".card-add-btn");
  if (!botonAgregar) return false;

  evento.preventDefault();
  if (botonAgregar.disabled) return true;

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
  const tarjeta = botonFavorito.closest(".product-card");
  if (!tarjeta?.dataset.id) return;

  const producto = {
    id: tarjeta.dataset.id,
    nombre: tarjeta.querySelector(".card-title-link")?.textContent?.trim() || "Producto",
    categoria: tarjeta.querySelector(".card-category")?.textContent?.trim() || "",
    precio: Number(tarjeta.dataset.precio) || 0,
    unidadVenta: tarjeta.querySelector(".card-unit")?.textContent?.trim() || "",
    imagen: tarjeta.querySelector(".card-img")?.getAttribute("src") || "",
    stock: tarjeta.dataset.stock !== undefined ? Number(tarjeta.dataset.stock) : null,
  };

  alternarFavorito(producto);
}
