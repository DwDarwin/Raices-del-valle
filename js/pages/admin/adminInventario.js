import {
  apiRequest,
  API_ENDPOINTS,
} from "../../services/api.js";
import { obtenerToken } from "../../services/auth.js";
import { formatearMoneda } from "../../utils/formato.js";
import { obtenerRutaImagenDesdeRaiz } from "../../utils/rutas.js";
import {
  crearElemento,
  el,
  simplificar,
} from "./adminDomUtils.js";
import {
  establecerImagenProducto,
  estaSubiendoImagen,
  inicializarSelectorImagenProducto,
  obtenerImagenProducto,
} from "./adminImagenProducto.js";
import {
  mostrarNotificacion,
  confirmarAccion,
} from "../../services/notificaciones.js";

async function cargarModalNotificaciones() {
  const contenedor = document.getElementById("notificaciones-container");

  if (!contenedor) {
    throw new Error("No existe el contenedor de notificaciones.");
  }

  if (document.getElementById("modalNotificacion")) {
    return;
  }

  const url = new URL("../../../pages/notificaciones.html", import.meta.url);
  const respuesta = await fetch(url);

  if (!respuesta.ok) {
    throw new Error("No fue posible cargar el modal de notificaciones.");
  }

  contenedor.innerHTML = await respuesta.text();
}

export const CATEGORIAS_PRODUCTO = {
  tuberculos: "Tubérculos",
  verduras: "Verduras",
  frutas: "Frutas",
  granos: "Granos",
  granja: "Granja",
  canastas: "Canastas",
};

export const ESTADOS_PRODUCTO = {
  publicado: "Publicado",
  borrador: "Borrador",
  agotado: "Agotado",
};

const STOCK_BAJO = 10;

let listaProductos = [];
let busqueda = "";
let filtroCategoria = "";
let filtroEstado = "";
let idProductoEditando = null;
let estadoInicialFormulario = "";

function construirHeadersAuth() {
  const token = obtenerToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function adaptarProductoBackend(producto) {
  return {
    id: String(producto.id),
    nombre: producto.nombre || "",
    descripcion: producto.descripcion || "",
    categoria: String(producto.categoria || "tuberculos").toLowerCase(),
    productor: producto.productor || "",
    precio: Number(producto.precio) || 0,
    unidadVenta: producto.unidadVenta || "unidad",
    stock: Number(producto.stock) || 0,
    estado: String(producto.estado || "publicado")
      .trim()
      .toLowerCase(),
    imagen: producto.imagen || "",
    activo: producto.activo,
  };
}

/* ---------- Servicios API de Productos (Fuente única de verdad: Backend) ---------- */

/**
 * GET /api/productos
 * Recibe List<ProductoDTO> en español desde Spring Boot:
 * [{ id, nombre, descripcion, categoria, productor, precio, unidadVenta, stock, estado, imagen }]
 */
async function consultarProductosApi() {
  const datos = await apiRequest(API_ENDPOINTS.productos, {
    method: "GET",
    headers: construirHeadersAuth(),
  });

  if (!Array.isArray(datos)) {
    throw new Error("La respuesta del backend no es una lista de productos.");
  }

  return datos.map(adaptarProductoBackend);
}

/**
 * POST /api/productos
 * Envía ProductoDTO en español:
 * { nombre, descripcion, categoria, productor, precio, unidadVenta, stock, estado, imagen }
 */
async function crearProductoApi(productoDTO) {
  return apiRequest(API_ENDPOINTS.productos, {
    method: "POST",
    headers: construirHeadersAuth(),
    body: JSON.stringify(productoDTO),
  });
}

/**
 * PUT /api/productos/{id}
 * Envía ProductoDTO en español:
 * { nombre, descripcion, categoria, productor, precio, unidadVenta, stock, estado, imagen }
 */
async function actualizarProductoApi(id, productoDTO) {
  return apiRequest(`${API_ENDPOINTS.productos}/${id}`, {
    method: "PUT",
    headers: construirHeadersAuth(),
    body: JSON.stringify(productoDTO),
  });
}

/**
 * DELETE /api/productos/{id}
 */
async function eliminarProductoApi(id) {
  return apiRequest(`${API_ENDPOINTS.productos}/${id}`, {
    method: "DELETE",
    headers: construirHeadersAuth(),
  });
}

/* ---------- Carga y Estado de Inventario ---------- */

function obtenerEstadoEfectivoProducto(producto) {
  const estado = String(producto.estado || "publicado").toLowerCase();
  if (estado === "borrador") return "borrador";
  if (estado === "agotado" || Number(producto.stock) <= 0) {
    return "agotado";
  }
  return "publicado";
}

function renderizarMensajeTablaProductos(mensaje) {
  const tbody = el("rows-productos");
  if (!tbody) return;

  tbody.replaceChildren();
  const fila = crearElemento("tr");
  const celda = crearElemento("td", "empty", mensaje);
  celda.colSpan = 6;
  fila.append(celda);
  tbody.append(fila);
}

export async function cargarProductosInventario() {
  try {
    listaProductos = await consultarProductosApi();
    renderizarInventario();
  } catch (error) {
    console.error("Error al cargar el inventario:", error);
    listaProductos = [];
    if (el("nav-count")) el("nav-count").textContent = "0";
    if (el("results")) {
      el("results").textContent = "No se pudo consultar el inventario";
    }
    renderizarMensajeTablaProductos(
      error.message ||
      "No fue posible cargar los productos desde el servidor.",
    );
  }
}

/* ---------- Renderizado de Tabla de Productos ---------- */

function crearFilaTablaProducto(producto) {
  const estado = obtenerEstadoEfectivoProducto(producto);
  const stock = Number(producto.stock) || 0;
  let notaStock = "Disponible";
  let claseStock = "";

  if (stock <= 0) {
    notaStock = "Sin existencias";
    claseStock = "low";
  } else if (stock <= STOCK_BAJO) {
    notaStock = "Stock bajo";
    claseStock = "low";
  }

  const fila = crearElemento("tr");
  fila.dataset.id = String(producto.id);

  // 1. Producto (imagen + nombre + productor + id)
  const celdaProducto = crearElemento("td");
  const contenedorProducto = crearElemento("div", "cell-product");
  const miniatura = crearElemento("div", "thumb");

  if (producto.imagen) {
    const imagen = crearElemento("img");
    imagen.src = obtenerRutaImagenDesdeRaiz(producto.imagen);
    imagen.alt = producto.nombre;
    imagen.addEventListener("error", () => imagen.remove(), { once: true });
    miniatura.append(imagen);
  }

  const infoProducto = crearElemento("div");
  infoProducto.append(
    crearElemento("strong", "", producto.nombre),
    crearElemento("small", "", producto.productor),
    crearElemento("small", "", `ID #${producto.id}`),
  );
  contenedorProducto.append(miniatura, infoProducto);
  celdaProducto.append(contenedorProducto);

  // 2. Categoría
  const celdaCategoria = crearElemento(
    "td",
    "",
    CATEGORIAS_PRODUCTO[producto.categoria] || producto.categoria,
  );

  // 3. Precio y unidadVenta
  const celdaPrecio = crearElemento("td");
  celdaPrecio.append(
    crearElemento("strong", "", formatearMoneda(producto.precio)),
    crearElemento("small", "", `por ${producto.unidadVenta}`),
  );

  // 4. Stock
  const celdaStock = crearElemento("td", claseStock);
  celdaStock.append(
    crearElemento("strong", "", `${stock} und.`),
    crearElemento("small", "", notaStock),
  );

  // 5. Estado
  const celdaEstado = crearElemento("td");
  celdaEstado.append(
    crearElemento(
      "span",
      `pill pill--${estado}`,
      ESTADOS_PRODUCTO[estado] || producto.estado,
    ),
  );

  // 6. Acciones
  const celdaAcciones = crearElemento("td", "actions");
  const botonEditar = crearElemento("button", "", "Editar");
  botonEditar.type = "button";
  botonEditar.dataset.accion = "editar";

  const botonEliminar = crearElemento("button", "danger", "Eliminar");
  botonEliminar.type = "button";
  botonEliminar.dataset.accion = "eliminar";

  celdaAcciones.append(botonEditar, botonEliminar);

  fila.append(
    celdaProducto,
    celdaCategoria,
    celdaPrecio,
    celdaStock,
    celdaEstado,
    celdaAcciones,
  );

  return fila;
}

export function renderizarInventario() {
  const tbody = el("rows-productos");
  if (!tbody) return;

  const productosFiltrados = listaProductos.filter((producto) => {
    if (filtroCategoria && producto.categoria !== filtroCategoria) return false;
    if (
      filtroEstado &&
      obtenerEstadoEfectivoProducto(producto) !== filtroEstado
    ) {
      return false;
    }
    if (
      busqueda &&
      !simplificar(`${producto.nombre} ${producto.productor}`).includes(
        simplificar(busqueda),
      )
    ) {
      return false;
    }
    return true;
  });

  tbody.replaceChildren();

  if (productosFiltrados.length === 0) {
    renderizarMensajeTablaProductos("No hay productos que coincidan.");
  } else {
    productosFiltrados.forEach((producto) => {
      tbody.append(crearFilaTablaProducto(producto));
    });
  }

  if (el("results")) {
    el("results").textContent =
      `Mostrando ${productosFiltrados.length} de ${listaProductos.length} productos`;
  }
  if (el("nav-count")) {
    el("nav-count").textContent = String(listaProductos.length);
  }
}

/* ---------- Formulario Modal de Producto ---------- */

function llenarSelectsCategorias() {
  let opciones = "";
  for (const clave in CATEGORIAS_PRODUCTO) {
    opciones += `<option value="${clave}">${CATEGORIAS_PRODUCTO[clave]}</option>`;
  }
  if (el("f-categoria")) {
    el("f-categoria").innerHTML = opciones;
  }
  if (el("filtro-categoria")) {
    el("filtro-categoria").innerHTML =
      `<option value="">Todas las categorías</option>${opciones}`;
  }
}

function limpiarErroresFormulario() {
  document.querySelectorAll(".error").forEach((elementoError) => {
    elementoError.textContent = "";
  });
}

function capturarEstadoFormulario() {
  return JSON.stringify({
    nombre: el("f-nombre")?.value.trim() || "",
    categoria: el("f-categoria")?.value || "",
    productor: el("f-productor")?.value.trim() || "",
    precio: el("f-precio")?.value || "0",
    unidadVenta: el("f-unidad-venta")?.value.trim() || "",
    stock: el("f-stock")?.value || "0",
    estado: el("f-estado")?.value || "",
    descripcion: el("f-descripcion")?.value.trim() || "",
    imagen: obtenerImagenProducto() || el("f-imagen")?.value.trim() || "",
  });
}

function tieneCambiosSinGuardar() {
  return capturarEstadoFormulario() !== estadoInicialFormulario;
}

function abrirFormularioProducto(producto) {
  limpiarErroresFormulario();
  idProductoEditando = producto ? producto.id : null;

  el("modal-eyebrow").textContent = producto
    ? "Editar producto"
    : "Nuevo en el catálogo";
  el("modal-title").textContent = producto
    ? "Editar producto"
    : "Crear producto";
  el("submit-btn").textContent = producto
    ? "Guardar cambios"
    : "Crear producto";

  el("f-nombre").value = producto ? producto.nombre : "";
  el("f-categoria").value = producto ? producto.categoria : "tuberculos";
  el("f-productor").value = producto ? producto.productor : "";
  el("f-precio").value = producto ? producto.precio : 0;
  el("f-unidad-venta").value = producto ? producto.unidadVenta : "kg";
  el("f-stock").value = producto ? producto.stock : 0;
  el("f-estado").value = producto
    ? obtenerEstadoEfectivoProducto(producto)
    : "borrador";
  el("f-descripcion").value = producto ? producto.descripcion || "" : "";
  establecerImagenProducto(producto ? producto.imagen : "");

  estadoInicialFormulario = capturarEstadoFormulario();
  el("modal-producto")?.showModal();
}

function cerrarFormularioProducto() {
  estadoInicialFormulario = "";
  el("modal-producto")?.close();
}

async function solicitarCierreFormularioProducto() {
  if (estaSubiendoImagen()) {
    if (el("err-imagen")) {
      el("err-imagen").textContent =
        "Espera a que termine de subir la imagen antes de cerrar.";
    }
    return;
  }

  if (!tieneCambiosSinGuardar()) {
    cerrarFormularioProducto();
    return;
  }

  await cargarModalNotificaciones();
  const descartar = await confirmarAccion({
    titulo: "¿Descartar cambios sin guardar?",
    mensaje:
      "Tienes datos ingresados en el formulario. Si cierras ahora, perderás el avance.",
    textoAceptar: "Sí, descartar",
    textoCancelar: "Seguir editando",
  });

  if (descartar) {
    cerrarFormularioProducto();
  }
}

function sincronizarEstadoConStock() {
  const campoStock = el("f-stock");
  const campoEstado = el("f-estado");
  if (!campoStock || !campoEstado) return;

  const valorStock = Number(campoStock.value);
  if (!Number.isFinite(valorStock)) return;

  if (valorStock === 0 && campoEstado.value !== "borrador") {
    campoEstado.value = "agotado";
    if (el("err-stock")) el("err-stock").textContent = "";
  } else if (valorStock > 0 && campoEstado.value === "agotado") {
    campoEstado.value = "publicado";
  }
}

function construirProductoDTO() {
  const stock = Number(el("f-stock").value);
  let estado = el("f-estado").value;

  // Regla coherente: si el stock queda en 0 y no está en borrador, pasa automáticamente a agotado
  if (stock === 0 && estado !== "borrador") {
    estado = "agotado";
  }

  return {
    nombre: el("f-nombre").value.trim(),
    categoria: el("f-categoria").value,
    productor: el("f-productor").value.trim(),
    precio: Number(el("f-precio").value),
    unidadVenta: el("f-unidad-venta").value.trim() || "unidad",
    stock,
    estado,
    descripcion: el("f-descripcion").value.trim(),
    imagen: obtenerImagenProducto(),
  };
}


function validarProductoDTO(productoDTO) {
  let esValido = true;

  if (productoDTO.nombre === "") {
    el("err-nombre").textContent =
      "Escribe el nombre del producto.";
    esValido = false;
  }

  if (productoDTO.productor === "") {
    el("err-productor").textContent =
      "Escribe el nombre del productor.";
    esValido = false;
  }

  // Validar precio
  if (
    !Number.isFinite(productoDTO.precio) ||
    productoDTO.precio < 0
  ) {
    el("err-precio").textContent =
      "El precio no puede ser negativo.";
    esValido = false;
  }

  // Validar stock
  if (
    !Number.isFinite(productoDTO.stock) ||
    productoDTO.stock < 0 ||
    !Number.isInteger(productoDTO.stock)
  ) {
    el("err-stock").textContent =
      "El stock no puede ser negativo y debe ser un número entero.";
    esValido = false;
  }

  // Un producto publicado debe tener precio y stock mayores que cero
  if (productoDTO.estado === "publicado") {
    if (productoDTO.precio === 0) {
      el("err-precio").textContent =
        "Un producto publicado debe tener un precio mayor que cero.";
      esValido = false;
    }

    if (productoDTO.stock === 0) {
      el("err-stock").textContent =
        "No puedes publicar un producto sin existencias.";
      esValido = false;
    }
  }

  // Validar URL de imagen
  if (!productoDTO.imagen.trim()) {
    el("err-imagen").textContent =
      "Debes colocar una URL con una imagen.";
    esValido = false;
  } else {
    try {
      const url = new URL(productoDTO.imagen);

      if (!["http:", "https:"].includes(url.protocol)) {
        throw new Error();
      }
    } catch {
      el("err-imagen").textContent =
        "Debes ingresar una URL válida para la imagen.";
      esValido = false;
    }
  }

  return esValido;
}


async function guardarProductoDesdeFormulario(evento) {
  evento.preventDefault();
  limpiarErroresFormulario();

  if (estaSubiendoImagen()) {
    el("err-imagen").textContent =
      "Espera a que termine de subir la imagen antes de guardar.";
    return;
  }

  const productoDTO = construirProductoDTO();
  if (!validarProductoDTO(productoDTO)) return;

  const botonGuardar = el("submit-btn");
  if (botonGuardar) botonGuardar.disabled = true;

  try {
    const esNuevoProducto = idProductoEditando === null;

    if (esNuevoProducto) {
      await crearProductoApi(productoDTO);
    } else {
      await actualizarProductoApi(idProductoEditando, productoDTO);
    }

    cerrarFormularioProducto();
    await cargarProductosInventario();

    await cargarModalNotificaciones();

    if (esNuevoProducto) {
      await mostrarNotificacion({
        tipo: "exito",
        titulo: "¡Producto creado exitosamente!",
        mensaje: "El producto ya está disponible en tu inventario."
      });
    } else {
      await mostrarNotificacion({
        tipo: "exito",
        titulo: "¡Producto actualizado!",
        mensaje: `Los cambios del producto "${productoDTO.nombre}" se guardaron correctamente.`
      });
    }
  } catch (error) {
    console.error("Error al registrar producto:", error);
    el("err-formulario").textContent =
      error.message || "No fue posible guardar el producto.";
  } finally {
    if (botonGuardar) botonGuardar.disabled = false;
  }
}


async function manejarAccionFilaProducto(evento) {
  const boton = evento.target.closest("button[data-accion]");
  if (!boton) return;

  const id = boton.closest("tr")?.dataset.id;
  const producto = listaProductos.find(
    (item) => String(item.id) === String(id),
  );

  if (!producto) return;

  if (boton.dataset.accion === "editar") {
    abrirFormularioProducto(producto);
    return;
  }

  if (boton.dataset.accion === "eliminar") {
    const confirmado = await confirmarAccion({
      titulo: "¿Eliminar producto?",
      mensaje: `¿Estás seguro de que deseas eliminar "${producto.nombre}"? Dejará de aparecer en el mercado.`,
      textoAceptar: "Eliminar",
      textoCancelar: "Cancelar",
    });

    if (!confirmado) return;

    try {
      await eliminarProductoApi(producto.id);
      await cargarProductosInventario();

      await mostrarNotificacion({
        tipo: "exito",
        titulo: "Producto eliminado",
        mensaje: `El producto "${producto.nombre}" fue eliminado correctamente.`,
      });

    } catch (error) {
      console.error("Error al eliminar producto:", error);

      await mostrarNotificacion({
        tipo: "error",
        titulo: "No se pudo eliminar",
        mensaje: error.message || "No fue posible eliminar el producto.",
      });
    }
  }
}


export function inicializarModuloInventario() {
  llenarSelectsCategorias();
  inicializarSelectorImagenProducto();

  el("form-producto")?.addEventListener(
    "submit",
    guardarProductoDesdeFormulario,
  );
  el("f-stock")?.addEventListener("input", sincronizarEstadoConStock);
  el("f-stock")?.addEventListener("change", sincronizarEstadoConStock);
  el("new-btn")?.addEventListener("click", () => abrirFormularioProducto(null));
  el("modal-close")?.addEventListener(
    "click",
    solicitarCierreFormularioProducto,
  );
  el("cancel-btn")?.addEventListener(
    "click",
    solicitarCierreFormularioProducto,
  );

  el("q-productos")?.addEventListener("input", () => {
    busqueda = el("q-productos").value;
    renderizarInventario();
  });

  el("filtro-categoria")?.addEventListener("change", () => {
    filtroCategoria = el("filtro-categoria").value;
    renderizarInventario();
  });

  el("filtro-estado-producto")?.addEventListener("change", () => {
    filtroEstado = el("filtro-estado-producto").value;
    renderizarInventario();
  });

  el("rows-productos")?.addEventListener("click", manejarAccionFilaProducto);

  // Evita cierres accidentales con la tecla Escape sin confirmar cambios sin guardar
  el("modal-producto")?.addEventListener("cancel", (evento) => {
    evento.preventDefault();
    solicitarCierreFormularioProducto();
  });

  cargarProductosInventario();
}
