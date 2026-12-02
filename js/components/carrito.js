import { API_ENDPOINTS } from "../services/api.js";
import { esUsuarioAdmin } from "../services/auth.js";
import {
  agregarProducto,
  actualizarCantidadProducto,
  eliminarProducto,
  obtenerCantidadTotal,
  obtenerCarrito,
  obtenerTotal,
  guardarCarrito,
  CLAVE_CARRITO,
  EVENTO_CARRITO_ACTUALIZADO,
} from "../storage/carritoStorage.js";
import { formatearMoneda } from "../utils/formato.js";
import {
  obtenerRutaImagenDesdeRaiz,
  obtenerRutaProyecto,
} from "../utils/rutas.js";

let productosCatalogo = [];

async function cargarProductosCatalogo() {
  try {
    const respuesta = await fetch(API_ENDPOINTS.productos);

    if (!respuesta.ok) {
      throw new Error(
        `Error al consultar productos: ${respuesta.status}`
      );
    }

    productosCatalogo = await respuesta.json();
    return true;

  } catch (error) {
    console.error("Error al cargar el catálogo del carrito:", error);
    return false;
  }
}

function obtenerProductosCatalogo() {
  return productosCatalogo;
}

export function inicializarCarrito() {
  if (esUsuarioAdmin()) {
    return;
  }

  const botonCarrito = document.getElementById("botonCarrito");
  const panelCarrito = document.getElementById("panelCarrito");
  const cerrarCarrito = document.getElementById("cerrarCarrito");
  const listaCarrito = document.getElementById("listaCarrito");
  const contadorCarrito = document.getElementById("contadorCarrito");
  const resumenCarrito = document.getElementById("resumenCarrito");
  const carritoVacio = document.getElementById("carritoVacio");
  const pieCarrito = document.getElementById("pieCarrito");
  const totalCarrito = document.getElementById("totalCarrito");
  const terminarCompra = document.getElementById("terminarCompra");
  const mensajeCarrito = document.getElementById("mensajeCarrito");

  if (!botonCarrito || !panelCarrito || !listaCarrito || !contadorCarrito) {
    return;
  }

  let carrito = obtenerCarrito();

  const cargaCatalogo = cargarProductosCatalogo().then((ok) => {
    if (ok) {
      sincronizarStockDesdeCatalogo();
      renderizarCarrito();
    }
    return ok;
  });

  function obtenerStockDisponible(idProducto, stockFallback = null) {
    const producto = obtenerProductosCatalogo().find(
      (item) => String(item.id) === String(idProducto),
    );
    if (producto) {
      const publicado =
        String(producto.estado || "publicado").trim().toLowerCase() ===
        "publicado";
      return publicado ? Math.max(0, Math.floor(Number(producto.stock) || 0)) : 0;
    }
    if (stockFallback !== null && stockFallback !== undefined) {
      const n = Math.floor(Number(stockFallback));
      return Number.isFinite(n) && n >= 0 ? n : null;
    }
    return null;
  }

  function sincronizarStockDesdeCatalogo() {
    let huboCambios = false;
    carrito.forEach((item) => {
      const stockVivo = obtenerStockDisponible(item.id, null);
      if (stockVivo !== null && item.stock !== stockVivo) {
        item.stock = stockVivo;
        huboCambios = true;
      }
    });
    if (huboCambios) {
      guardarCarrito(carrito);
    }
  }

  function mostrarMensaje(mensaje) {
    mensajeCarrito.textContent = mensaje;
    mensajeCarrito.hidden = false;
  }

  function limpiarMensaje() {
    mensajeCarrito.textContent = "";
    mensajeCarrito.hidden = true;
  }

  function abrirCarrito() {
    panelCarrito.hidden = false;
    botonCarrito.setAttribute("aria-expanded", "true");
  }

  function cerrarPanel() {
    panelCarrito.hidden = true;
    botonCarrito.setAttribute("aria-expanded", "false");
  }

  function crearElemento(tag, clase, texto) {
    const elemento = document.createElement(tag);

    if (clase) {
      elemento.className = clase;
    }

    if (texto !== undefined) {
      elemento.textContent = texto;
    }

    return elemento;
  }

  document.addEventListener(EVENTO_CARRITO_ACTUALIZADO, (evento) => {
    if (evento.detail?.origen === "carrito") {
      return;
    }

    carrito = obtenerCarrito();
    renderizarCarrito();
  });

  function renderizarCarrito() {
    listaCarrito.replaceChildren();

    const cantidadTotal = obtenerCantidadTotal(carrito);
    const total = obtenerTotal(carrito);

    contadorCarrito.textContent =
      cantidadTotal > 99 ? "99+" : String(cantidadTotal);

    botonCarrito.setAttribute(
      "aria-label",
      `Abrir carrito, ${cantidadTotal} ${
        cantidadTotal === 1 ? "producto" : "productos"
      }`,
    );

    resumenCarrito.textContent = `${cantidadTotal} ${cantidadTotal === 1 ? "producto" : "productos"}`;

    totalCarrito.textContent = formatearMoneda(total);

    carritoVacio.hidden = carrito.length > 0;
    pieCarrito.hidden = carrito.length === 0;

    carrito.forEach((item) => {
      const articulo = crearElemento("article", "carrito-item");

      const imagen = crearElemento("img", "carrito-item-imagen");
      imagen.alt = item.nombre;

      if (item.imagen) {
        imagen.src = obtenerRutaImagenDesdeRaiz(item.imagen);
      } else {
        imagen.hidden = true;
      }

      imagen.addEventListener(
        "error",
        () => {
          imagen.hidden = true;
        },
        { once: true },
      );

      const contenido = crearElemento("div", "carrito-item-contenido");

      const nombre = crearElemento("h3", "carrito-item-nombre", item.nombre);
      const encabezado = crearElemento("div", "carrito-item-encabezado");

      const botonEliminar = crearElemento("button", "carrito-eliminar");

      botonEliminar.type = "button";
      botonEliminar.dataset.accion = "eliminar";
      botonEliminar.dataset.id = item.id;
      botonEliminar.setAttribute(
        "aria-label",
        `Eliminar ${item.nombre} del carrito`,
      );
      botonEliminar.title = "Eliminar producto";

      const iconoEliminar = crearElemento("i", "bx bx-trash bx-sm");
      iconoEliminar.setAttribute("aria-hidden", "true");

      botonEliminar.append(iconoEliminar);
      encabezado.append(nombre, botonEliminar);

      const presentacion = crearElemento(
        "span",
        "carrito-item-presentacion",
        item.unidad,
      );

      const precio = crearElemento(
        "span",
        "carrito-item-precio",
        `${formatearMoneda(item.precio)}${item.unidad ? ` / ${item.unidad}` : " c/u"}`,
      );

      const final = crearElemento("div", "carrito-item-final");
      const controles = crearElemento("div", "carrito-cantidad");

      const botonMenos = crearElemento("button", "", "−");
      botonMenos.type = "button";
      botonMenos.dataset.accion = "restar";
      botonMenos.dataset.id = item.id;
      botonMenos.setAttribute(
        "aria-label",
        `Restar una unidad de ${item.nombre}`,
      );

      const cantidad = crearElemento("span", "", String(item.cantidad));

      const stockDisponible = obtenerStockDisponible(item.id, item.stock);

      const botonMas = crearElemento("button", "", "+");
      botonMas.type = "button";
      botonMas.dataset.accion = "sumar";
      botonMas.dataset.id = item.id;
      botonMas.disabled =
        stockDisponible !== null && item.cantidad >= stockDisponible;
      botonMas.setAttribute(
        "aria-label",
        `Agregar una unidad de ${item.nombre}`,
      );

      controles.append(botonMenos, cantidad, botonMas);

      const subtotal = crearElemento(
        "span",
        "carrito-item-subtotal",
        formatearMoneda(item.precio * item.cantidad),
      );

      final.append(controles, subtotal);
      contenido.append(encabezado);

      if (item.unidad) {
        contenido.append(presentacion);
      }

      contenido.append(precio, final);
      articulo.append(imagen, contenido);
      listaCarrito.append(articulo);
    });
  }

  function actualizarCarrito() {
    const panelEstabaAbierto = !panelCarrito.hidden;

    const guardado = guardarCarrito(carrito);

    renderizarCarrito();

    if (panelEstabaAbierto) {
      panelCarrito.hidden = false;
      botonCarrito.setAttribute("aria-expanded", "true");
    }

    if (!guardado) {
      mostrarMensaje(
        "No se pudo guardar el carrito en este navegador. " +
          "Tus cambios podrían perderse al recargar.",
      );
    }
  }

  let temporizadorToast = null;
  let temporizadorOcultarToast = null;
  let temporizadorAlerta = null;
  let temporizadorOcultarAlerta = null;

  function obtenerCapaToasts() {
    let capa = document.getElementById("carritoToastCapa");
    if (capa) return capa;

    capa = crearElemento("div", "carrito-toast-capa");
    capa.id = "carritoToastCapa";
    document.body.appendChild(capa);
    return capa;
  }

  function obtenerToastCarrito() {
    const capa = obtenerCapaToasts();
    const existente = capa.querySelector("#carritoToast");
    if (existente) return existente;

    const toast = crearElemento("div", "carrito-toast");
    toast.id = "carritoToast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.hidden = true;

    const encabezado = crearElemento("div", "carrito-toast-encabezado");
    const icono = crearElemento("i", "bx bx-check carrito-toast-icono");
    icono.setAttribute("aria-hidden", "true");
    encabezado.append(icono, document.createTextNode("Agregado al carrito"));

    const cuerpo = crearElemento("div", "carrito-toast-cuerpo");

    const imagen = crearElemento("img", "carrito-toast-imagen");
    imagen.alt = "";

    const contenido = crearElemento("div", "carrito-toast-contenido");
    const nombre = crearElemento("strong", "carrito-toast-nombre");

    const detalles = crearElemento("dl", "carrito-toast-lista");

    const filaUnidad = crearElemento("div", "carrito-toast-fila");
    filaUnidad.append(
      crearElemento("dt", "", "Presentación:"),
      crearElemento("dd", "carrito-toast-unidad"),
    );

    const filaCantidad = crearElemento("div", "carrito-toast-fila");
    filaCantidad.append(
      crearElemento("dt", "", "Cantidad:"),
      crearElemento("dd", "carrito-toast-cantidad"),
    );

    const filaTotal = crearElemento("div", "carrito-toast-fila");
    filaTotal.append(
      crearElemento("dt", "", "Total:"),
      crearElemento("dd", "carrito-toast-total"),
    );

    detalles.append(filaUnidad, filaCantidad, filaTotal);
    contenido.append(nombre, detalles);
    cuerpo.append(imagen, contenido);

    toast.append(encabezado, cuerpo);
    capa.append(toast);
    return toast;
  }

  function obtenerToastAlertaStock() {
    const capa = obtenerCapaToasts();
    const existente = capa.querySelector("#carritoToastAlerta");
    if (existente) return existente;

    const alerta = crearElemento("div", "carrito-toast-alerta");
    alerta.id = "carritoToastAlerta";
    alerta.setAttribute("role", "alert");
    alerta.setAttribute("aria-live", "assertive");
    alerta.hidden = true;

    const icono = crearElemento("i", "bx bx-error-circle carrito-toast-alerta-icono");
    icono.setAttribute("aria-hidden", "true");

    const texto = crearElemento("div", "carrito-toast-alerta-texto");
    const titulo = crearElemento("strong", "carrito-toast-alerta-titulo");
    const descripcion = crearElemento("p", "carrito-toast-alerta-mensaje");
    texto.append(titulo, descripcion);

    alerta.append(icono, texto);
    capa.append(alerta);
    return alerta;
  }

  function ocultarToastCarrito(inmediato = false) {
    const toast = document.getElementById("carritoToast");
    if (!toast) return;
    toast.classList.remove("visible");

    if (temporizadorToast) clearTimeout(temporizadorToast);
    if (temporizadorOcultarToast) clearTimeout(temporizadorOcultarToast);

    if (inmediato) {
      toast.hidden = true;
      return;
    }

    temporizadorOcultarToast = setTimeout(() => {
      if (!toast.classList.contains("visible")) {
        toast.hidden = true;
      }
    }, 650);
  }

  function ocultarToastAlertaStock(inmediato = false) {
    const alerta = document.getElementById("carritoToastAlerta");
    if (!alerta) return;
    alerta.classList.remove("visible");

    if (temporizadorAlerta) clearTimeout(temporizadorAlerta);
    if (temporizadorOcultarAlerta) clearTimeout(temporizadorOcultarAlerta);

    if (inmediato) {
      alerta.hidden = true;
      return;
    }

    temporizadorOcultarAlerta = setTimeout(() => {
      if (!alerta.classList.contains("visible")) {
        alerta.hidden = true;
      }
    }, 550);
  }

  function mostrarToastAlertaStock(titulo, mensaje) {
    ocultarToastCarrito(true);

    const alerta = obtenerToastAlertaStock();
    const tituloEl = alerta.querySelector(".carrito-toast-alerta-titulo");
    const mensajeEl = alerta.querySelector(".carrito-toast-alerta-mensaje");

    if (tituloEl) tituloEl.textContent = titulo;
    if (mensajeEl) mensajeEl.textContent = mensaje;

    if (temporizadorAlerta) clearTimeout(temporizadorAlerta);
    if (temporizadorOcultarAlerta) clearTimeout(temporizadorOcultarAlerta);

    alerta.hidden = false;
    requestAnimationFrame(() => {
      alerta.classList.add("visible");
    });

    temporizadorAlerta = setTimeout(() => {
      ocultarToastAlertaStock();
    }, 2800);
  }

  function mostrarToastCarrito(producto, cantidad = 1) {
    ocultarToastAlertaStock(true);

    const toast = obtenerToastCarrito();
    const imagen = toast.querySelector(".carrito-toast-imagen");
    const nombre = toast.querySelector(".carrito-toast-nombre");
    const unidadEl = toast.querySelector(".carrito-toast-unidad");
    const cantidadEl = toast.querySelector(".carrito-toast-cantidad");
    const totalEl = toast.querySelector(".carrito-toast-total");

    const nombreProducto = producto?.nombre ?? producto?.name ?? "Producto";
    const unidad = producto?.unidadVenta ?? producto?.unit ?? "Unidad";
    const precio = Number(producto?.precio ?? producto?.price) || 0;
    const rutaImagen = producto?.imagen ?? producto?.image ?? "";

    if (imagen) {
      if (rutaImagen) {
        imagen.src = obtenerRutaImagenDesdeRaiz(rutaImagen);
        imagen.alt = nombreProducto;
        imagen.hidden = false;
        imagen.onerror = () => {
          imagen.hidden = true;
        };
      } else {
        imagen.hidden = true;
      }
    }

    if (nombre) {
      nombre.textContent = nombreProducto;
    }

    if (unidadEl) {
      unidadEl.textContent = unidad;
    }

    if (cantidadEl) {
      cantidadEl.textContent = String(cantidad);
    }

    if (totalEl) {
      totalEl.textContent = formatearMoneda(precio * cantidad);
    }

    if (temporizadorToast) {
      clearTimeout(temporizadorToast);
    }
    if (temporizadorOcultarToast) {
      clearTimeout(temporizadorOcultarToast);
    }

    toast.hidden = false;
    requestAnimationFrame(() => {
      toast.classList.add("visible");
    });

    temporizadorToast = setTimeout(() => {
      ocultarToastCarrito();
    }, 2400);
  }

  function agregarProductoDesdeCatalogo(productoId, cantidad = 1) {
    const productos = obtenerProductosCatalogo();

    const productoOriginal = productos.find(
      (producto) => String(producto.id) === String(productoId),
    );

    if (!productoOriginal) {
      mostrarMensaje(
        "No encontramos ese producto en el catálogo. " +
          "Actualiza la página e inténtalo de nuevo.",
      );
      return;
    }

    const nombreProducto =
      productoOriginal.nombre ?? productoOriginal.name ?? "este producto";
    const stockDisponible = obtenerStockDisponible(
      productoOriginal.id,
      productoOriginal.stock,
    );
    const existente = carrito.find(
      (item) => String(item.id) === String(productoOriginal.id),
    );
    const cantidadActual = existente ? existente.cantidad : 0;

    if (stockDisponible !== null && stockDisponible <= 0) {
      mostrarToastAlertaStock(
        "Producto sin stock",
        `${nombreProducto} no tiene unidades disponibles por el momento.`,
      );
      return;
    }

    if (stockDisponible !== null && cantidadActual >= stockDisponible) {
      mostrarToastAlertaStock(
        "No hay más stock disponible",
        `Ya agregaste todas las unidades disponibles de ${nombreProducto}.`,
      );
      return;
    }

    const cantidadAAgregar =
      stockDisponible !== null
        ? Math.min(cantidad, stockDisponible - cantidadActual)
        : cantidad;

    limpiarMensaje();
    agregarProducto(carrito, productoOriginal, cantidadAAgregar);

    actualizarCarrito();

    const stockRestante =
      stockDisponible !== null
        ? Math.max(0, stockDisponible - (cantidadActual + cantidadAAgregar))
        : null;

    if (stockRestante === 0) {
      mostrarToastAlertaStock(
        "Stock completo en tu carrito",
        `Agregaste la última unidad disponible de ${nombreProducto}. No queda más stock.`,
      );
      return;
    }

    mostrarToastCarrito(productoOriginal, cantidadAAgregar);
  }

  botonCarrito.addEventListener("click", () => {
    if (panelCarrito.hidden) {
      abrirCarrito();
    } else {
      cerrarPanel();
    }
  });

  cerrarCarrito.addEventListener("click", cerrarPanel);

  listaCarrito.addEventListener("click", (evento) => {
    const boton = evento.target.closest("button[data-accion]");

    if (!boton) {
      return;
    }

    const id = boton.dataset.id;
    const accion = boton.dataset.accion;

    if (!carrito.some((item) => String(item.id) === String(id))) {
      return;
    }

    limpiarMensaje();

    if (accion === "sumar") {
      const itemActual = carrito.find((item) => String(item.id) === String(id));
      const stockDisponible = obtenerStockDisponible(id, itemActual?.stock);

      if (
        stockDisponible !== null &&
        itemActual &&
        itemActual.cantidad >= stockDisponible
      ) {
        mostrarMensaje(
          `Solo hay ${stockDisponible} ${stockDisponible === 1 ? "unidad disponible" : "unidades disponibles"} de ${itemActual.nombre}.`,
        );
        return;
      }

      actualizarCantidadProducto(carrito, id, 1, stockDisponible);
    }

    if (accion === "restar") {
      actualizarCantidadProducto(carrito, id, -1);
    }

    if (accion === "eliminar") {
      carrito = eliminarProducto(carrito, id);
    }

    actualizarCarrito();
  });

  terminarCompra.addEventListener("click", () => {
    window.location.href = new URL(
      "pages/canasta.html",
      obtenerRutaProyecto(),
    ).href;
  });

document.addEventListener("raices:agregar-carrito", async (evento) => {
    const detalle = evento.detail;

    if (!detalle || detalle.productoId == null) {
      return;
    }

    const catalogoDisponible = await cargaCatalogo;

    if (!catalogoDisponible) {
      mostrarMensaje(
        "No fue posible consultar el catálogo. Inténtalo nuevamente."
      );
      return;
    }

    agregarProductoDesdeCatalogo(
      detalle.productoId,
      Math.max(1, Math.floor(Number(detalle.cantidad) || 1)),
    );
});

  document.addEventListener(
    "click",
    (evento) => {
      if (panelCarrito.hidden) {
        return;
      }

      const objetivo = evento.target;

      if (
        objetivo instanceof Element &&
        (objetivo.closest("#panelCarrito") || objetivo.closest("#botonCarrito"))
      ) {
        return;
      }

      cerrarPanel();
    },
    true,
  );

  document.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape" && !panelCarrito.hidden) {
      cerrarPanel();
      botonCarrito.focus();
    }
  });

  window.addEventListener("storage", (evento) => {
    if (evento.key === CLAVE_CARRITO) {
      carrito = obtenerCarrito();
      renderizarCarrito();
    }
  });

  renderizarCarrito();
}
