import {
  crearTarjetaProducto,
  vincularEventosTarjetas,
} from "../components/productCard.js";
import { API_ENDPOINTS, apiRequest } from "../services/api.js";
import { esUsuarioAdmin } from "../services/auth.js";
import { obtenerRutaProyecto } from "../utils/rutas.js";
import {
  EVENTO_FAVORITOS_ACTUALIZADOS,
  PREFIJO_CLAVE_FAVORITOS,
  limpiarFavoritos,
  obtenerFavoritos,
} from "../storage/favoritosStorage.js";

const grid = document.getElementById("favoritosGrid");
const vacio = document.getElementById("favoritosVacio");
const contador = document.getElementById("favoritosCounter");
const btnLimpiar = document.getElementById("btnLimpiarFavoritos");

let catalogoPorId = new Map();

async function cargarCatalogoVivo() {
  try {
    const productos = await apiRequest(API_ENDPOINTS.productos);
    if (Array.isArray(productos)) {
      catalogoPorId = new Map(
        productos.map((producto) => [String(producto.id), producto]),
      );
    }
  } catch (error) {
    console.warn("No se pudo sincronizar el catálogo en favoritos:", error);
  }
}

function combinarConCatalogoVivo(favoritos) {
  return favoritos.map((item) => {
    const vivo = catalogoPorId.get(String(item.id));
    if (!vivo) return item;

    const publicado =
      String(vivo.estado || "publicado").trim().toLowerCase() === "publicado";

    return {
      ...item,
      nombre: vivo.nombre ?? item.nombre,
      categoria: vivo.categoria ?? item.categoria,
      precio: Number(vivo.precio ?? item.precio) || 0,
      unidadVenta: vivo.unidadVenta ?? item.unidadVenta,
      imagen: vivo.imagen ?? item.imagen,
      stock: publicado ? Math.max(0, Math.floor(Number(vivo.stock) || 0)) : 0,
    };
  });
}

function renderizarFavoritos() {
  if (!grid || !vacio || !contador) return;

  const favoritos = combinarConCatalogoVivo(obtenerFavoritos());
  const cantidad = favoritos.length;

  contador.textContent = `${cantidad} ${cantidad === 1 ? "producto guardado" : "productos guardados"}`;
  if (btnLimpiar) btnLimpiar.hidden = cantidad === 0;
  vacio.hidden = cantidad > 0;
  grid.hidden = cantidad === 0;

  if (cantidad === 0) {
    grid.replaceChildren();
    return;
  }

  grid.innerHTML = favoritos
    .map((producto) => crearTarjetaProducto(producto, true))
    .join("");

  vincularEventosTarjetas(grid, document);
}

btnLimpiar?.addEventListener("click", () => {
  limpiarFavoritos();
});

document.addEventListener(EVENTO_FAVORITOS_ACTUALIZADOS, renderizarFavoritos);

window.addEventListener("storage", (evento) => {
  if (evento.key && evento.key.startsWith(PREFIJO_CLAVE_FAVORITOS)) {
    renderizarFavoritos();
  }
});

async function inicializarFavoritos() {
  if (esUsuarioAdmin()) {
    if (contador) contador.textContent = "Modo administrador";
    if (btnLimpiar) btnLimpiar.hidden = true;
    if (grid) {
      grid.hidden = true;
      grid.replaceChildren();
    }
    if (vacio) {
      vacio.hidden = false;
      const titulo = vacio.querySelector("h2");
      const texto = vacio.querySelector("p");
      const enlace = vacio.querySelector("a");
      if (titulo) titulo.textContent = "Favoritos exclusivos para clientes";
      if (texto) {
        texto.textContent =
          "Estás navegando con una cuenta de administrador. Usa una cuenta de cliente para guardar favoritos y comprar.";
      }
      if (enlace) {
        enlace.textContent = "Ir al panel de administración";
        enlace.dataset.ruta = "pages/admin.html";
        enlace.href = new URL("pages/admin.html", obtenerRutaProyecto()).href;
      }
    }
    return;
  }

  renderizarFavoritos();
  await cargarCatalogoVivo();
  renderizarFavoritos();
}

inicializarFavoritos();
