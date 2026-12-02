import {
  apiRequest,
  API_ENDPOINTS,
} from "../../services/api.js";
import { obtenerToken } from "../../services/auth.js";
import {
  formatearFecha,
  formatearMoneda,
} from "../../utils/formato.js";
import {
  crearElemento,
  el,
  simplificar,
} from "./adminDomUtils.js";

export const ESTADOS_PEDIDO = {
  pendiente: "Pendiente",
  preparacion: "En preparación",
  enviado: "Enviado",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

const COSTO_ENVIO_BASE = 14000;

let listaPedidos = [];
let busquedaPedidos = "";
let filtroEstadoPedidos = "";
let filtroDescuentoPedidos = "";
let idPedidoActivoEnModal = null;
const cacheUsuariosCompradores = new Map();

function construirHeadersAuth() {
  const token = obtenerToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function primerValorValido(...candidatos) {
  for (const valor of candidatos) {
    if (valor === null || valor === undefined) continue;
    const texto = String(valor).trim();
    if (texto !== "" && texto !== "-" && texto !== "null" && texto !== "undefined") {
      return texto;
    }
  }
  return "";
}

function normalizarDatosComprador(origen, idUsuarioFallback = "") {
  const usuario = origen?.usuario || origen?.cliente || origen?.usuarioDTO || {};
  const id = primerValorValido(
    origen?.idUsuario,
    origen?.id_usuario,
    origen?.usuarioId,
    usuario?.id,
    usuario?.id_usuario,
    idUsuarioFallback,
  );

  return {
    id: id || "-",
    nombre: primerValorValido(
      usuario?.nombre,
      usuario?.nombreCompleto,
      origen?.nombreUsuario,
      origen?.nombreCliente,
      origen?.clienteNombre,
      origen?.usuarioNombre,
      origen?.nombre,
    ),
    documento: primerValorValido(
      usuario?.documento,
      usuario?.numeroDocumento,
      usuario?.cedula,
      origen?.documentoUsuario,
      origen?.documentoCliente,
      origen?.clienteDocumento,
      origen?.usuarioDocumento,
      origen?.numeroDocumento,
      origen?.documento,
    ),
    telefono: primerValorValido(
      usuario?.telefono,
      usuario?.numeroTelefono,
      usuario?.celular,
      origen?.telefonoUsuario,
      origen?.telefonoCliente,
      origen?.clienteTelefono,
      origen?.usuarioTelefono,
      origen?.numeroTelefono,
      origen?.celular,
      origen?.telefono,
    ),
    correo: primerValorValido(
      usuario?.correo,
      usuario?.email,
      usuario?.emailUsuario,
      origen?.correoUsuario,
      origen?.correoCliente,
      origen?.clienteCorreo,
      origen?.usuarioCorreo,
      origen?.emailUsuario,
      origen?.emailCliente,
      origen?.correo,
      origen?.email,
    ),
  };
}

function tieneDatosCompradorIncompletos(usuario) {
  return (
    !usuario?.nombre ||
    !usuario?.documento ||
    !usuario?.telefono ||
    !usuario?.correo
  );
}

function combinarDatosComprador(actual, remoto) {
  return {
    id: primerValorValido(actual?.id, remoto?.id) || "-",
    nombre: primerValorValido(actual?.nombre, remoto?.nombre),
    documento: primerValorValido(actual?.documento, remoto?.documento),
    telefono: primerValorValido(actual?.telefono, remoto?.telefono),
    correo: primerValorValido(actual?.correo, remoto?.correo),
  };
}

function adaptarEstadoPedido(estadoRaw) {
  const clave = String(estadoRaw || "pendiente")
    .toLowerCase()
    .trim();

  if (ESTADOS_PEDIDO[clave]) {
    return clave;
  }

  if (clave.includes("prep") || clave.includes("cosecha")) return "preparacion";
  if (
    clave.includes("env") ||
    clave.includes("camino") ||
    clave.includes("ruta")
  ) {
    return "enviado";
  }
  if (clave.includes("entreg") || clave.includes("complet")) return "entregado";
  if (clave.includes("cancel")) return "cancelado";

  return "pendiente";
}

function adaptarDetallePedidoBackend(detalle, indice = 0) {
  const cantidad = Number(detalle?.cantidad) || 0;
  const precioUnitario = Number(detalle?.precioUnitario) || 0;
  const subtotal = Number(detalle?.subtotal) || cantidad * precioUnitario;
  const producto = detalle?.producto || {};

  return {
    id: detalle?.id ?? indice + 1,
    idPedido: detalle?.idPedido,
    idProducto: detalle?.idProducto ?? producto.id ?? indice + 1,
    nombreProducto:
      detalle?.nombreProducto || producto.nombre || "Producto del mercado",
    unidadVenta: detalle?.unidadVenta || producto.unidadVenta || "",
    cantidad,
    precioUnitario,
    subtotal,
  };
}

function adaptarPedidoBackend(pedido, indice = 0) {
  const id = pedido?.id ?? indice + 1;
  const codigoPedido =
    pedido?.codigoPedido || `RDV-${String(id).padStart(6, "0")}`;
  const usuario = normalizarDatosComprador(pedido);
  const idUsuario = usuario.id;

  const detallesRaw = Array.isArray(pedido?.detalles) ? pedido.detalles : [];
  const detalles = detallesRaw.map(adaptarDetallePedidoBackend);

  const subtotalCalculado = detalles.reduce(
    (acumulado, item) => acumulado + item.subtotal,
    0,
  );

  const subtotal = Number(pedido?.subtotal ?? subtotalCalculado) || 0;
  const descuento = Number(pedido?.descuento) || 0;
  const total = Number(pedido?.total) || Math.max(0, subtotal - descuento);
  const costoEnvio =
    pedido?.costoEnvio !== undefined
      ? Number(pedido.costoEnvio)
      : Math.max(0, total - (subtotal - descuento)) || COSTO_ENVIO_BASE;

  return {
    id,
    codigoPedido,
    idUsuario,
    estado: adaptarEstadoPedido(pedido?.estado),
    usuario,
    subtotal,
    descuento,
    costoEnvio,
    total,
    fechaPedido: pedido?.fechaPedido || new Date().toISOString(),
    detalles,
  };
}

/* ---------- Servicios API de Pedidos ---------- */

/**
 * GET /api/pedidos
 * Recibe List<PedidoResponseDTO> en español:
 * [{
 *   id,
 *   codigoPedido,
 *   idUsuario,
 *   estado,
 *   usuario: { id, nombre, documento, telefono, correo },
 *   subtotal,
 *   descuento,
 *   costoEnvio,
 *   total,
 *   fechaPedido,
 *   detalles: [{ id, idPedido, idProducto, nombreProducto, unidadVenta, cantidad, precioUnitario, subtotal }]
 * }]
 */
async function consultarPedidosApi() {
  const datos = await apiRequest(API_ENDPOINTS.pedidos, {
    method: "GET",
    headers: construirHeadersAuth(),
  });

  if (!Array.isArray(datos)) {
    throw new Error("La respuesta del backend no es una lista de pedidos.");
  }

  return datos.map(adaptarPedidoBackend);
}

/**
 * PATCH /api/pedidos/{id}/estado
 * Envía: { estado: "pendiente" | "preparacion" | "enviado" | "entregado" | "cancelado" }
 */
async function actualizarEstadoPedidoApi(idPedido, nuevoEstado) {
  return apiRequest(`${API_ENDPOINTS.pedidos}/${idPedido}/estado`, {
    method: "PATCH",
    headers: {
      ...construirHeadersAuth(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ estado: nuevoEstado }),
  });
}

/* ---------- Carga y Gestión de Estado ---------- */

function actualizarContadorPedidos(cantidad) {
  const contadorPedidos = el("nav-orders");
  if (!contadorPedidos) return;
  const total = Number(cantidad);
  contadorPedidos.textContent =
    Number.isFinite(total) && total >= 0 ? String(total) : "0";
}

function llenarSelectsEstadoPedido() {
  let opciones = "";
  for (const clave in ESTADOS_PEDIDO) {
    opciones += `<option value="${clave}">${ESTADOS_PEDIDO[clave]}</option>`;
  }

  if (el("f-ped-estado")) {
    el("f-ped-estado").innerHTML =
      `<option value="">Todos los estados</option>${opciones}`;
  }
  if (el("det-pedido-estado-select")) {
    el("det-pedido-estado-select").innerHTML = opciones;
  }
}

function aplicarClaseSelectEstado(selectElemento, estado) {
  if (!selectElemento) return;
  selectElemento.className = `order-status-select order-status-select--${estado}`;
}

function renderizarMensajeTablaPedidos(mensaje) {
  const tbody = el("rows-pedidos");
  if (!tbody) return;

  tbody.replaceChildren();
  const fila = crearElemento("tr");
  const celda = crearElemento("td", "empty", mensaje);
  celda.colSpan = 6;
  fila.append(celda);
  tbody.append(fila);
}

async function consultarUsuarioPorIdApi(idUsuario) {
  const clave = String(idUsuario);
  if (cacheUsuariosCompradores.has(clave)) {
    return cacheUsuariosCompradores.get(clave);
  }

  const datos = await apiRequest(`${API_ENDPOINTS.usuarios}/${clave}`, {
    method: "GET",
    headers: construirHeadersAuth(),
  });

  if (!datos) return null;

  const comprador = normalizarDatosComprador({ usuario: datos }, clave);
  cacheUsuariosCompradores.set(clave, comprador);
  return comprador;
}

async function enriquecerCompradoresPedidos(pedidos) {
  const idsFaltantes = [
    ...new Set(
      pedidos
        .filter(
          (pedido) =>
            tieneDatosCompradorIncompletos(pedido.usuario) &&
            /^\d+$/.test(String(pedido.idUsuario)),
        )
        .map((pedido) => String(pedido.idUsuario)),
    ),
  ];

  if (idsFaltantes.length === 0) return pedidos;

  try {
    const usuarios = await apiRequest(API_ENDPOINTS.usuarios, {
      method: "GET",
      headers: construirHeadersAuth(),
    });

    if (Array.isArray(usuarios)) {
      usuarios.forEach((usuario) => {
        if (usuario?.id != null) {
          const clave = String(usuario.id);
          cacheUsuariosCompradores.set(
            clave,
            normalizarDatosComprador({ usuario }, clave),
          );
        }
      });
    }
  } catch {
    // Si el endpoint listado general no está disponible, se consultan individualmente
  }

  const idsPendientes = idsFaltantes.filter(
    (id) => !cacheUsuariosCompradores.has(id),
  );

  if (idsPendientes.length > 0) {
    await Promise.allSettled(
      idsPendientes.map((id) => consultarUsuarioPorIdApi(id)),
    );
  }

  return pedidos.map((pedido) => {
    const remoto = cacheUsuariosCompradores.get(String(pedido.idUsuario));
    if (!remoto) return pedido;
    return {
      ...pedido,
      usuario: combinarDatosComprador(pedido.usuario, remoto),
    };
  });
}

export async function cargarPedidos() {
  try {
    const pedidosApi = await consultarPedidosApi();
    listaPedidos = await enriquecerCompradoresPedidos(pedidosApi);
    renderizarVistaPedidos();
  } catch (error) {
    console.error("Error al cargar pedidos desde el backend:", error);
    listaPedidos = [];
    actualizarContadorPedidos(0);
    if (el("orders-results")) {
      el("orders-results").textContent = "No se pudo conectar con el servidor";
    }
    renderizarMensajeTablaPedidos(
      "No fue posible cargar los pedidos desde el servidor.",
    );
  }
}

async function cambiarEstadoDePedido(idPedido, nuevoEstado) {
  if (!ESTADOS_PEDIDO[nuevoEstado]) return;

  try {
    await actualizarEstadoPedidoApi(idPedido, nuevoEstado);
  } catch (error) {
  console.error("Error al actualizar el estado del pedido:", error);

  alert(
    error.message ||
    "No fue posible actualizar el estado del pedido."
  );

  await cargarPedidos();
  return;
}

  listaPedidos = listaPedidos.map((pedido) =>
    String(pedido.id) === String(idPedido)
      ? { ...pedido, estado: nuevoEstado }
      : pedido,
  );

  renderizarVistaPedidos();

  if (
    idPedidoActivoEnModal !== null &&
    String(idPedidoActivoEnModal) === String(idPedido)
  ) {
    const selectModal = el("det-pedido-estado-select");
    if (selectModal) {
      selectModal.value = nuevoEstado;
      aplicarClaseSelectEstado(selectModal, nuevoEstado);
    }
  }
}

function coincideBusquedaPedido(pedido, termino) {
  if (!termino) return true;

  const textoProductos = pedido.detalles
    .map((detalle) => detalle.nombreProducto)
    .join(" ");

  const textoComparable = simplificar(
    `${pedido.codigoPedido} ${pedido.usuario.nombre} ${pedido.usuario.documento} ${pedido.usuario.correo} ${textoProductos}`,
  );

  return textoComparable.includes(simplificar(termino));
}

function filtrarPedidos(pedidos) {
  return pedidos.filter((pedido) => {
    if (filtroEstadoPedidos && pedido.estado !== filtroEstadoPedidos) {
      return false;
    }
    if (
      filtroDescuentoPedidos === "con-descuento" &&
      pedido.descuento <= 0
    ) {
      return false;
    }
    if (
      filtroDescuentoPedidos === "sin-descuento" &&
      pedido.descuento > 0
    ) {
      return false;
    }
    return coincideBusquedaPedido(pedido, busquedaPedidos);
  });
}

/* ---------- Renderizado de Tabla y Modal de Pedidos ---------- */

function crearSelectorEstadoFila(pedido) {
  const select = crearElemento("select");
  aplicarClaseSelectEstado(select, pedido.estado);
  select.dataset.accion = "cambiar-estado";
  select.setAttribute(
    "aria-label",
    `Cambiar estado del pedido ${pedido.codigoPedido}`,
  );

  for (const clave in ESTADOS_PEDIDO) {
    const opcion = crearElemento("option", "", ESTADOS_PEDIDO[clave]);
    opcion.value = clave;
    if (clave === pedido.estado) {
      opcion.selected = true;
    }
    select.append(opcion);
  }

  return select;
}

function crearFilaTablaPedido(pedido) {
  const fila = crearElemento("tr");
  fila.dataset.pedidoId = String(pedido.id);

  // 1. Pedido (codigoPedido + fechaPedido)
  const celdaPedido = crearElemento("td");
  celdaPedido.append(
    crearElemento("strong", "order-code", pedido.codigoPedido),
    crearElemento("small", "", formatearFecha(pedido.fechaPedido)),
  );

  // 2. Cliente (usuario.nombre + usuario.telefono)
  const celdaCliente = crearElemento("td");
  celdaCliente.append(
    crearElemento("strong", "", pedido.usuario.nombre || "Cliente Raíces del Valle"),
    crearElemento(
      "small",
      "",
      pedido.usuario.telefono
        ? `Tel. ${pedido.usuario.telefono}`
        : pedido.usuario.correo || "Sin teléfono registrado",
    ),
  );

  // 3. Resumen de compra (detalles)
  const totalUnidades = pedido.detalles.reduce(
    (suma, detalle) => suma + detalle.cantidad,
    0,
  );
  const resumenNombres = pedido.detalles
    .map((detalle) => `${detalle.cantidad}x ${detalle.nombreProducto}`)
    .join(", ");

  const celdaCompra = crearElemento("td", "order-items-preview");
  const listaNombres = crearElemento(
    "small",
    "",
    resumenNombres || "Sin productos",
  );
  listaNombres.title = resumenNombres;

  celdaCompra.append(
    crearElemento(
      "strong",
      "",
      `${pedido.detalles.length} ${pedido.detalles.length === 1 ? "producto" : "productos"} · ${totalUnidades} und.`,
    ),
    listaNombres,
  );

  // 4. Total (total + descuento)
  const celdaTotal = crearElemento("td");
  celdaTotal.append(crearElemento("strong", "", formatearMoneda(pedido.total)));
  if (pedido.descuento > 0) {
    celdaTotal.append(
      crearElemento(
        "small",
        "order-discount-note",
        `Cupón aplicado (-${formatearMoneda(pedido.descuento)})`,
      ),
    );
  } else {
    celdaTotal.append(crearElemento("small", "", "Precio regular"));
  }

  // 5. Estado
  const celdaEstado = crearElemento("td");
  celdaEstado.append(crearSelectorEstadoFila(pedido));

  // 6. Acciones
  const celdaAcciones = crearElemento("td", "actions");
  const botonVer = crearElemento("button", "", "Ver detalle");
  botonVer.type = "button";
  botonVer.dataset.accion = "ver-pedido";
  celdaAcciones.append(botonVer);

  fila.append(
    celdaPedido,
    celdaCliente,
    celdaCompra,
    celdaTotal,
    celdaEstado,
    celdaAcciones,
  );

  return fila;
}

function renderizarTablaPedidos(pedidosFiltrados, totalPedidos) {
  const tbody = el("rows-pedidos");
  if (!tbody) return;

  tbody.replaceChildren();

  if (pedidosFiltrados.length === 0) {
    renderizarMensajeTablaPedidos(
      "No hay pedidos que coincidan con la búsqueda.",
    );
  } else {
    pedidosFiltrados.forEach((pedido) => {
      tbody.append(crearFilaTablaPedido(pedido));
    });
  }

  if (el("orders-results")) {
    el("orders-results").textContent =
      `Mostrando ${pedidosFiltrados.length} de ${totalPedidos} pedidos`;
  }
}

export function renderizarVistaPedidos() {
  const pedidosFiltrados = filtrarPedidos(listaPedidos);
  actualizarContadorPedidos(listaPedidos.length);
  renderizarTablaPedidos(pedidosFiltrados, listaPedidos.length);
}

function crearFilaDetalleModalPedido(detalle) {
  const fila = crearElemento("tr");

  const celdaNombre = crearElemento("td");
  celdaNombre.append(crearElemento("strong", "", detalle.nombreProducto));
  if (detalle.unidadVenta) {
    celdaNombre.append(crearElemento("small", "", detalle.unidadVenta));
  }

  const celdaCantidad = crearElemento("td", "", `${detalle.cantidad} und.`);
  const celdaPrecio = crearElemento(
    "td",
    "",
    formatearMoneda(detalle.precioUnitario),
  );
  const celdaSubtotal = crearElemento("td");
  celdaSubtotal.append(
    crearElemento("strong", "", formatearMoneda(detalle.subtotal)),
  );

  fila.append(celdaNombre, celdaCantidad, celdaPrecio, celdaSubtotal);

  return fila;
}

function pintarDatosClienteEnModal(usuario) {
  el("det-cliente-nombre").textContent =
    usuario?.nombre || "Cliente Raíces del Valle";
  el("det-cliente-documento").textContent =
    `Documento: ${usuario?.documento || "No registrado"}`;
  el("det-cliente-telefono").textContent =
    `Teléfono: ${usuario?.telefono || "No registrado"}`;
  el("det-cliente-correo").textContent =
    `Correo: ${usuario?.correo || "No registrado"}`;
}

async function abrirModalDetallePedido(pedido) {
  if (!pedido) return;

  idPedidoActivoEnModal = pedido.id;

  el("modal-pedido-title").textContent = `Pedido ${pedido.codigoPedido}`;
  el("modal-pedido-fecha").textContent =
    `Realizado el ${formatearFecha(pedido.fechaPedido)}`;

  pintarDatosClienteEnModal(pedido.usuario);

  const selectEstadoModal = el("det-pedido-estado-select");
  if (selectEstadoModal) {
    selectEstadoModal.value = pedido.estado;
    aplicarClaseSelectEstado(selectEstadoModal, pedido.estado);
  }

  const totalUnidades = pedido.detalles.reduce(
    (suma, detalle) => suma + detalle.cantidad,
    0,
  );

  el("det-pedido-items-count").textContent =
    `${pedido.detalles.length} ${pedido.detalles.length === 1 ? "producto" : "productos"} (${totalUnidades} unidades en total)`;

  const tbodyDetalles = el("det-pedido-rows");
  tbodyDetalles.replaceChildren();

  if (pedido.detalles.length === 0) {
    const filaVacia = crearElemento("tr");
    const celdaVacia = crearElemento(
      "td",
      "empty",
      "No hay productos registrados en este pedido.",
    );
    celdaVacia.colSpan = 4;
    filaVacia.append(celdaVacia);
    tbodyDetalles.append(filaVacia);
  } else {
    pedido.detalles.forEach((detalle) => {
      tbodyDetalles.append(crearFilaDetalleModalPedido(detalle));
    });
  }

  el("det-pedido-subtotal").textContent = formatearMoneda(pedido.subtotal);
  el("det-pedido-descuento").textContent =
    pedido.descuento > 0 ? `-${formatearMoneda(pedido.descuento)}` : "$ 0";
  el("det-pedido-fila-envio").hidden = pedido.costoEnvio <= 0;
  el("det-pedido-envio").textContent = formatearMoneda(pedido.costoEnvio);
  el("det-pedido-total").textContent = formatearMoneda(pedido.total);

  el("modal-pedido")?.showModal();

  // Si el pedido llegó sin todos los datos del comprador, intentar completarlos por ID
  if (
    tieneDatosCompradorIncompletos(pedido.usuario) &&
    /^\d+$/.test(String(pedido.idUsuario))
  ) {
    try {
      const remoto = await consultarUsuarioPorIdApi(pedido.idUsuario);
      if (remoto && String(idPedidoActivoEnModal) === String(pedido.id)) {
        pedido.usuario = combinarDatosComprador(pedido.usuario, remoto);
        pintarDatosClienteEnModal(pedido.usuario);
        renderizarVistaPedidos();
      }
    } catch {
      // Mantiene el fallback limpio si el usuario ya no existe o no hay permiso
    }
  }
}

function cerrarModalDetallePedido() {
  const modalPedido = el("modal-pedido");
  idPedidoActivoEnModal = null;
  if (modalPedido && modalPedido.open) {
    modalPedido.close();
  }
}

export function inicializarModuloPedidos() {
  llenarSelectsEstadoPedido();

  el("q-pedidos")?.addEventListener("input", () => {
    busquedaPedidos = el("q-pedidos").value;
    renderizarVistaPedidos();
  });

  el("f-ped-estado")?.addEventListener("change", () => {
    filtroEstadoPedidos = el("f-ped-estado").value;
    renderizarVistaPedidos();
  });

  el("f-ped-descuento")?.addEventListener("change", () => {
    filtroDescuentoPedidos = el("f-ped-descuento").value;
    renderizarVistaPedidos();
  });

  el("rows-pedidos")?.addEventListener("click", (evento) => {
    const boton = evento.target.closest('button[data-accion="ver-pedido"]');
    if (!boton) return;
    const idPedido = boton.closest("tr")?.dataset.pedidoId;
    const pedido = listaPedidos.find(
      (item) => String(item.id) === String(idPedido),
    );
    abrirModalDetallePedido(pedido);
  });

  el("rows-pedidos")?.addEventListener("change", (evento) => {
    const select = evento.target.closest(
      'select[data-accion="cambiar-estado"]',
    );
    if (!select) return;
    const idPedido = select.closest("tr")?.dataset.pedidoId;
    cambiarEstadoDePedido(idPedido, select.value);
  });

  el("det-pedido-estado-select")?.addEventListener("change", (evento) => {
    if (idPedidoActivoEnModal === null) return;
    cambiarEstadoDePedido(idPedidoActivoEnModal, evento.target.value);
  });

  el("modal-pedido-close")?.addEventListener("click", cerrarModalDetallePedido);
  el("modal-pedido-accept")?.addEventListener(
    "click",
    cerrarModalDetallePedido,
  );
  el("modal-pedido")?.addEventListener("click", (evento) => {
    if (evento.target === el("modal-pedido")) {
      cerrarModalDetallePedido();
    }
  });

  cargarPedidos();
}
