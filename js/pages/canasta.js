import { esUsuarioAdmin, obtenerSesion } from "../services/auth.js";
import { mostrarNotificacion } from "../services/notificaciones.js";
import {
  obtenerCarrito,
  guardarCarrito,
  eliminarCarrito,
  CLAVE_CARRITO,
  EVENTO_CARRITO_ACTUALIZADO,
} from "../storage/carritoStorage.js";
import {
  CODIGO_DESCUENTO,
  PORCENTAJE_DESCUENTO,
  marcarCuponUsadoUsuario,
  puedeUsarCuponUsuario,
} from "../storage/suscripcionStorage.js";
import {
  formatearFecha,
  formatearMoneda,
} from "../utils/formato.js";
import {
  obtenerRutaImagenDesdeRaiz,
  obtenerRutaProyecto,
} from "../utils/rutas.js";
import { API_ENDPOINTS } from "../services/api.js";

const ENVIO_BASE = 14000;

const MENSAJES_GENERICOS_HTTP = new Set([
  "conflict",
  "bad request",
  "unauthorized",
  "forbidden",
  "not found",
  "internal server error",
]);

async function diagnosticarConflictoStock(itemsCanasta) {
  try {
    const resp = await fetch(API_ENDPOINTS.productos);
    if (!resp.ok) return "";
    const catalogo = await resp.json();
    if (!Array.isArray(catalogo)) return "";

    const porId = new Map(catalogo.map((p) => [String(p.id), p]));
    const incidencias = [];

    for (const item of itemsCanasta) {
      const producto = porId.get(String(item.id));
      if (!producto) {
        incidencias.push(`${item.nombre || "Un producto"} ya no está disponible`);
        continue;
      }

      const stock = Number(producto.stock) || 0;
      const publicado =
        String(producto.estado || "").trim().toLowerCase() === "publicado";

      if (!publicado || stock <= 0) {
        incidencias.push(`${producto.nombre} está agotado`);
      } else if (Number(item.cantidad) > stock) {
        incidencias.push(
          `${producto.nombre} solo tiene ${stock} ${stock === 1 ? "unidad disponible" : "unidades disponibles"}`,
        );
      }
    }

    if (incidencias.length > 0) {
      return `${incidencias.join(". ")}. Ajusta tu canasta e inténtalo nuevamente.`;
    }
  } catch {
    // Si falla el diagnóstico, se usa el mensaje estándar
  }

  return "";
}

async function construirMensajeErrorPedido(status, resultado, itemsCanasta) {
  const mensajeBackend = String(
    resultado.mensaje || resultado.detalle || resultado.message || "",
  ).trim();

  if (
    mensajeBackend &&
    !MENSAJES_GENERICOS_HTTP.has(mensajeBackend.toLowerCase())
  ) {
    return mensajeBackend;
  }

  if (status === 409) {
    const detalleStock = await diagnosticarConflictoStock(itemsCanasta);
    return (
      detalleStock ||
      "Uno o más productos de tu canasta no tienen stock suficiente o ya no están disponibles. Revisa las cantidades e inténtalo nuevamente."
    );
  }

  if (status === 401) {
    return "Tu sesión expiró. Inicia sesión nuevamente para completar tu compra.";
  }

  return `No fue posible registrar el pedido (error ${status}). Inténtalo nuevamente.`;
}

function crearElemento(tag, clase, texto) {
  const elemento = document.createElement(tag);

  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;

  return elemento;
}

function inicializarCanasta() {
  const lista = document.getElementById("listaCanasta");
  const estadoVacio = document.getElementById("canastaVacia");
  const cantidadProductos = document.getElementById("cantidadProductos");

  const subtotalElemento = document.getElementById("subtotalCanasta");
  const envioElemento = document.getElementById("envioCanasta");
  const filaDescuento = document.getElementById("filaDescuento");
  const descuentoElemento = document.getElementById("descuentoCanasta");
  const totalElemento = document.getElementById("totalCanasta");

  const botonContinuar = document.getElementById("continuarPago");
  const modal = document.getElementById("modalFacturacion");
  const botonCerrarModal = document.getElementById("cerrarModalFacturacion");

  const ordenNumero = document.getElementById("ordenNumero");
  const ordenFecha = document.getElementById("ordenFecha");
  const ordenCliente = document.getElementById("ordenCliente");
  const ordenListaProductos = document.getElementById("ordenListaProductos");
  const ordenSubtotal = document.getElementById("ordenSubtotal");
  const ordenFilaDescuento = document.getElementById("ordenFilaDescuento");
  const ordenDescuento = document.getElementById("ordenDescuento");
  const ordenEnvio = document.getElementById("ordenEnvio");
  const ordenTotal = document.getElementById("ordenTotal");

  const botonAplicarDescuento = document.getElementById("aplicarDescuento");
  const codigoDescuento = document.getElementById("codigoDescuento");
  const mensajeDescuento = document.getElementById("mensajeDescuento");

  const modalSesion = document.getElementById("modalSesionRequerida");
  const botonIrALogin = document.getElementById("irALogin");
  const botonCerrarModalSesion = document.getElementById("cerrarModalSesion");
  const botonCerrarModalFacturacion = document.getElementById("cerrarModalFacturacion");

  if (!lista || !estadoVacio) return;

  if (esUsuarioAdmin()) {
    lista.hidden = true;
    estadoVacio.hidden = false;
    cantidadProductos.textContent = "Modo administrador";

    const tituloVacio = estadoVacio.querySelector("h2");
    const textoVacio = estadoVacio.querySelector("p");
    const enlaceVacio = estadoVacio.querySelector("a");

    if (tituloVacio) tituloVacio.textContent = "Compras deshabilitadas para administrador";
    if (textoVacio) {
      textoVacio.textContent =
        "Estás navegando con una cuenta de administrador. Para realizar compras, inicia sesión con una cuenta de cliente.";
    }
    if (enlaceVacio) {
      enlaceVacio.textContent = "Ir al panel de administración";
      enlaceVacio.dataset.ruta = "pages/admin.html";
      enlaceVacio.href = new URL("pages/admin.html", obtenerRutaProyecto()).href;
    }

    if (botonContinuar) {
      botonContinuar.disabled = true;
      botonContinuar.textContent = "Solo disponible para clientes";
    }
    if (codigoDescuento) codigoDescuento.disabled = true;
    if (botonAplicarDescuento) botonAplicarDescuento.disabled = true;
    return;
  }

  let carrito = obtenerCarrito();
  let descuentoAplicado = 0;
  const stockPorProducto = new Map();

  function obtenerStockDisponibleItem(item) {
    if (stockPorProducto.has(String(item.id))) {
      return stockPorProducto.get(String(item.id));
    }
    if (item.stock !== null && item.stock !== undefined) {
      const n = Math.floor(Number(item.stock));
      return Number.isFinite(n) && n >= 0 ? n : null;
    }
    return null;
  }

  async function sincronizarStockCatalogo() {
    try {
      const resp = await fetch(API_ENDPOINTS.productos);
      if (!resp.ok) return;
      const catalogo = await resp.json();
      if (!Array.isArray(catalogo)) return;

      stockPorProducto.clear();
      catalogo.forEach((producto) => {
        const publicado =
          String(producto.estado || "publicado").trim().toLowerCase() ===
          "publicado";
        const stock = publicado
          ? Math.max(0, Math.floor(Number(producto.stock) || 0))
          : 0;
        stockPorProducto.set(String(producto.id), stock);
      });

      let huboCambios = false;
      carrito.forEach((item) => {
        const stockVivo = stockPorProducto.get(String(item.id));
        if (stockVivo !== undefined && item.stock !== stockVivo) {
          item.stock = stockVivo;
          huboCambios = true;
        }
      });

      if (huboCambios) {
        guardarCarrito(carrito);
      }

      renderizar();
    } catch {
      // Si falla la sincronización, el backend sigue validando al confirmar
    }
  }


  async function registrarPedido(usuario, token) {
    const totales = calcularTotales(carrito, descuentoAplicado);

    const pedido = {
      idUsuario: usuario.id,
      descuento: Number(totales.descuento.toFixed(2)),
      items: carrito.map(item => ({
        idProducto: Number(item.id),
        cantidad: Number(item.cantidad)
      }))
    };

    try {
      const respuesta = await fetch(API_ENDPOINTS.pedidos, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(pedido)
      });

      const textoRespuesta = await respuesta.text();

      let resultado = {};

      try {
        resultado = textoRespuesta
          ? JSON.parse(textoRespuesta)
          : {};
      } catch {
        resultado = { message: textoRespuesta };
      }

      if (!respuesta.ok) {
        const mensaje = await construirMensajeErrorPedido(
          respuesta.status,
          resultado,
          carrito,
        );
        throw new Error(mensaje);
      }

      return resultado;

    } catch (error) {
      console.error("Error al registrar el pedido:", error);
      throw error;
    }
  }


  function calcularTotales(items, porcentajeDescuento) {
    const unidades = items.reduce((suma, item) => suma + item.cantidad, 0);
    const subtotal = items.reduce(
      (suma, item) => suma + item.precio * item.cantidad,
      0,
    );
    const costoEnvio = items.length > 0 ? ENVIO_BASE : 0;
    const descuento = subtotal * porcentajeDescuento;
    const total = Math.max(0, subtotal - descuento) + costoEnvio;

    return { unidades, subtotal, costoEnvio, descuento, total };
  }

  function renderizar() {
    lista.replaceChildren();

    const { unidades, subtotal, costoEnvio, descuento, total } =
      calcularTotales(carrito, descuentoAplicado);

    cantidadProductos.textContent = `${unidades} ${unidades === 1 ? "producto" : "productos"}`;

    subtotalElemento.textContent = formatearMoneda(subtotal);
    envioElemento.textContent = formatearMoneda(costoEnvio);
    filaDescuento.hidden = descuento === 0;
    descuentoElemento.textContent = `-${formatearMoneda(descuento)}`;
    totalElemento.textContent = formatearMoneda(total);

    estadoVacio.hidden = carrito.length > 0;
    lista.hidden = carrito.length === 0;
    botonContinuar.disabled = carrito.length === 0;

    carrito.forEach((item) => {
      const articulo = crearElemento("article", "canasta-item");

      const imagen = crearElemento("img", "canasta-item-imagen");
      imagen.alt = item.nombre || "Producto del mercado";

      if (item.imagen) {
        imagen.src = obtenerRutaImagenDesdeRaiz(item.imagen);

        imagen.addEventListener(
          "error",
          () => {
            imagen.hidden = true;
          },
          { once: true },
        );
      } else {
        imagen.hidden = true;
      }

      const detalle = crearElemento("div", "canasta-item-detalle");

      const categoria = crearElemento(
        "span",
        "canasta-item-categoria",
        item.categoria || "Sin categoría",
      );

      const nombre = crearElemento(
        "h2",
        "canasta-item-nombre",
        item.nombre || "Producto",
      );

      const presentacion = crearElemento(
        "span",
        "canasta-item-presentacion",
        item.unidad || "Presentación no especificada",
      );

      // Botón para eliminar individualmente el producto.
      const eliminar = crearElemento("button", "canasta-item-eliminar");

      eliminar.type = "button";
      eliminar.dataset.accion = "eliminar";
      eliminar.dataset.id = item.id;

      eliminar.setAttribute(
        "aria-label",
        `Eliminar ${item.nombre || "producto"}`,
      );

      const iconoEliminar = crearElemento("i", "bx bx-trash");

      iconoEliminar.setAttribute("aria-hidden", "true");

      eliminar.append(iconoEliminar, document.createTextNode("Eliminar"));

      const stockDisponible = obtenerStockDisponibleItem(item);

      detalle.append(categoria, nombre, presentacion);

      if (stockDisponible !== null && item.cantidad > stockDisponible) {
        const textoAlerta =
          stockDisponible <= 0
            ? "Producto agotado por el momento"
            : `Solo quedan ${stockDisponible} ${stockDisponible === 1 ? "unidad disponible" : "unidades disponibles"}`;
        detalle.append(
          crearElemento("span", "canasta-item-stock-alerta", textoAlerta),
        );
      }

      detalle.append(eliminar);

      // Controles de cantidad.
      const controles = crearElemento("div", "canasta-cantidad");

      const menos = crearElemento("button", "", "−");
      menos.type = "button";
      menos.dataset.accion = "restar";
      menos.dataset.id = item.id;

      menos.setAttribute("aria-label", `Restar una unidad de ${item.nombre}`);

      const cantidad = crearElemento("span", "", String(item.cantidad));

      const mas = crearElemento("button", "", "+");
      mas.type = "button";
      mas.dataset.accion = "sumar";
      mas.dataset.id = item.id;
      mas.disabled =
        stockDisponible !== null && item.cantidad >= stockDisponible;

      mas.setAttribute("aria-label", `Agregar una unidad de ${item.nombre}`);

      controles.append(menos, cantidad, mas);

      const precio = crearElemento(
        "strong",
        "canasta-item-subtotal",
        formatearMoneda(item.precio * item.cantidad),
      );

      articulo.append(imagen, detalle, controles, precio);

      lista.append(articulo);
    });
  }


  function renderizarDetallePedido(pedidoResponse, usuario) {
    if (ordenNumero) {
      ordenNumero.textContent = pedidoResponse.codigoPedido;
    }

    if (ordenFecha) {
      ordenFecha.textContent = formatearFecha(
        pedidoResponse.fechaPedido || new Date()
      );
    }
    if (ordenCliente) {
      ordenCliente.textContent = usuario?.nombre || "Cliente";
    }

    if (ordenListaProductos) {
      ordenListaProductos.replaceChildren();

      (pedidoResponse.detalles || []).forEach((detalle) => {
        const li = crearElemento("li", "orden-item");
        const info = crearElemento("div", "orden-item-info");

        const nombre = crearElemento(
          "span",
          "orden-item-nombre",
          detalle.nombreProducto || "Producto"
        );

        const detalleCantidad = crearElemento(
          "span",
          "orden-item-cantidad",
          `${detalle.cantidad} x ${formatearMoneda(Number(detalle.precioUnitario))}`
        );

        const subtotalItem = crearElemento(
          "span",
          "orden-item-subtotal",
          formatearMoneda(Number(detalle.subtotal))
        );

        info.append(nombre, detalleCantidad);
        li.append(info, subtotalItem);
        ordenListaProductos.append(li);
      });
    }

    if (ordenSubtotal) {
      ordenSubtotal.textContent = formatearMoneda(
        Number(pedidoResponse.subtotal)
      );
    }

    if (ordenFilaDescuento && ordenDescuento) {
      ordenFilaDescuento.hidden =
        Number(pedidoResponse.descuento) === 0;

      ordenDescuento.textContent =
        `-${formatearMoneda(Number(pedidoResponse.descuento))}`;
    }

    if (ordenEnvio) {
      ordenEnvio.textContent = formatearMoneda(
        Number(pedidoResponse.costoEnvio)
      );
    }

    if (ordenTotal) {
      ordenTotal.textContent = formatearMoneda(
        Number(pedidoResponse.total)
      );
    }
  }

  botonCerrarModalFacturacion?.addEventListener("click", () => {
    window.location.href = obtenerRutaProyecto().href;
  });


  function sincronizarDesdeAlmacenamiento() {
    carrito = obtenerCarrito();
    renderizar();
  }

  function actualizar() {
    if (!guardarCarrito(carrito)) {
      mostrarNotificacion({
        tipo: "error",
        titulo: "No se pudo guardar",
        mensaje: "No se pudieron guardar los cambios de tu canasta.",
      });
    }

    renderizar();
  }

  lista.addEventListener("click", (evento) => {
    const boton = evento.target.closest("button[data-accion]");

    if (!boton) return;

    const id = boton.dataset.id;
    const accion = boton.dataset.accion;

    const indice = carrito.findIndex((item) => String(item.id) === String(id));

    if (indice === -1) return;

    if (accion === "sumar") {
      const stockDisponible = obtenerStockDisponibleItem(carrito[indice]);
      if (
        stockDisponible !== null &&
        carrito[indice].cantidad >= stockDisponible
      ) {
        return;
      }
      carrito[indice].cantidad += 1;
    } else if (accion === "restar") {
      carrito[indice].cantidad -= 1;

      if (carrito[indice].cantidad <= 0) {
        carrito.splice(indice, 1);
      }
    } else if (accion === "eliminar") {
      carrito.splice(indice, 1);
    }

    actualizar();
  });

  botonContinuar.addEventListener("click", async () => {
    if (carrito.length === 0) return;

    const sesion = obtenerSesion();

    if (!sesion) {
      if (modalSesion && !modalSesion.open) {
        modalSesion.showModal();
      }

      return;
    }

    botonContinuar.disabled = true;
    botonContinuar.textContent = "Registrando pedido...";

    try {
      const pedidoResponse = await registrarPedido(
        sesion.usuario,
        sesion.token
      );

      if (descuentoAplicado > 0) {
        marcarCuponUsadoUsuario(sesion.usuario);
      }

      renderizarDetallePedido(pedidoResponse, sesion.usuario);

      eliminarCarrito();
      carrito = [];
      descuentoAplicado = 0;

      if (codigoDescuento) {
        codigoDescuento.value = "";
      }

      if (mensajeDescuento) {
        mensajeDescuento.hidden = true;
        mensajeDescuento.textContent = "";
      }

      renderizar();

      if (typeof modal.showModal === "function") {
        modal.showModal();
      }

    } catch (error) {
      console.error("Error al finalizar la compra:", error);

      await mostrarNotificacion({
        tipo: "advertencia",
        titulo: "No pudimos completar tu pedido",
        mensaje:
          error.message ||
          "No fue posible registrar tu compra. Inténtalo nuevamente.",
        textoAceptar: "Revisar canasta",
      });
    } finally {
      botonContinuar.disabled = carrito.length === 0;
      botonContinuar.innerHTML = `
            Realizar compra
            <i class="bx bx-check-shield" aria-hidden="true"></i>
        `;
    }
  });

  botonCerrarModal.addEventListener("click", () => {
    modal.close();
  });

  modal.addEventListener("click", (evento) => {
    if (evento.target === modal) {
      modal.close();
    }
  });

  // Cerrar el modal cuando el usuario decide seguir revisando su canasta.
  const botonCerrarModalSesionX = document.getElementById("cerrarModalSesionX");

  botonCerrarModalSesion?.addEventListener("click", () => {
    modalSesion.close();
  });

  botonCerrarModalSesionX?.addEventListener("click", () => {
    modalSesion.close();
  });

  modalSesion?.addEventListener("click", (evento) => {
    if (evento.target === modalSesion) {
      modalSesion.close();
    }
  });

  botonIrALogin.addEventListener("click", () => {
    const urlLogin = new URL("pages/login.html", obtenerRutaProyecto());

    urlLogin.searchParams.set("redirect", "canasta.html");

    window.location.href = urlLogin.href;
  });

  botonAplicarDescuento.addEventListener("click", () => {
    const codigoIngresado = codigoDescuento.value.trim().toUpperCase();
    const sesion = obtenerSesion();

    if (!codigoIngresado) {
      descuentoAplicado = 0;
      mensajeDescuento.textContent = "Escribe un código para continuar.";
    } else if (codigoIngresado !== CODIGO_DESCUENTO) {
      descuentoAplicado = 0;
      mensajeDescuento.textContent = "El código de descuento no es válido.";
    } else {
      const validacion = puedeUsarCuponUsuario(sesion?.usuario);
      if (!validacion.permitido) {
        descuentoAplicado = 0;
        mensajeDescuento.textContent = validacion.motivo;
      } else {
        descuentoAplicado = PORCENTAJE_DESCUENTO;
        codigoDescuento.value = codigoIngresado;
        mensajeDescuento.textContent =
          "Código aplicado. Tienes un 5% de descuento (uso único).";
      }
    }

    mensajeDescuento.hidden = false;
    renderizar();
  });

  document.addEventListener(
    EVENTO_CARRITO_ACTUALIZADO,
    sincronizarDesdeAlmacenamiento,
  );

  window.addEventListener("storage", (evento) => {
    if (evento.key === CLAVE_CARRITO) {
      sincronizarDesdeAlmacenamiento();
    }
  });

  renderizar();
  sincronizarStockCatalogo();
}

inicializarCanasta();
