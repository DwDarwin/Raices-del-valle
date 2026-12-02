import { obtenerUsuario } from "../services/auth.js";

export const PREFIJO_CLAVE_FAVORITOS = "rdv:favoritos:";
export const CLAVE_FAVORITOS_INVITADO = `${PREFIJO_CLAVE_FAVORITOS}invitado`;
export const EVENTO_FAVORITOS_ACTUALIZADOS = "rdv:favoritos-actualizados";

function obtenerClaveActual() {
  const usuario = obtenerUsuario();
  if (usuario?.id !== undefined && usuario?.id !== null) {
    return `${PREFIJO_CLAVE_FAVORITOS}${usuario.id}`;
  }
  return CLAVE_FAVORITOS_INVITADO;
}

function leerPorClave(clave) {
  try {
    const crudo = localStorage.getItem(clave);
    if (!crudo) return [];
    const parsed = JSON.parse(crudo);
    return Array.isArray(parsed)
      ? parsed.filter((item) => item && item.id != null)
      : [];
  } catch (error) {
    console.error("No se pudieron leer los favoritos:", error);
    return [];
  }
}

function guardarPorClave(clave, lista) {
  try {
    localStorage.setItem(clave, JSON.stringify(lista));
    document.dispatchEvent(
      new CustomEvent(EVENTO_FAVORITOS_ACTUALIZADOS, {
        detail: { favoritos: lista },
      }),
    );
    return true;
  } catch (error) {
    console.error("No se pudieron guardar los favoritos:", error);
    return false;
  }
}

export function normalizarProductoFavorito(producto) {
  const stockBruto = producto.stock ?? producto.inventario;
  const stock =
    stockBruto !== undefined && stockBruto !== null && stockBruto !== ""
      ? Math.max(0, Math.floor(Number(stockBruto) || 0))
      : null;

  return {
    id: String(producto.id),
    nombre: producto.nombre ?? producto.name ?? "Producto",
    categoria: producto.categoria ?? producto.category ?? "",
    precio: Number(producto.precio ?? producto.price) || 0,
    unidadVenta: producto.unidadVenta ?? producto.unit ?? "",
    imagen: producto.imagen ?? producto.image ?? "",
    stock,
  };
}

export function obtenerFavoritos() {
  return leerPorClave(obtenerClaveActual());
}

export function esFavorito(idProducto) {
  const id = String(idProducto);
  return obtenerFavoritos().some((item) => String(item.id) === id);
}

export function obtenerCantidadFavoritos() {
  return obtenerFavoritos().length;
}

export function alternarFavorito(producto) {
  if (!producto || producto.id == null) {
    return { activo: false, favoritos: obtenerFavoritos() };
  }

  const clave = obtenerClaveActual();
  const actuales = leerPorClave(clave);
  const id = String(producto.id);
  const existe = actuales.some((item) => String(item.id) === id);

  const nuevos = existe
    ? actuales.filter((item) => String(item.id) !== id)
    : [normalizarProductoFavorito(producto), ...actuales];

  guardarPorClave(clave, nuevos);
  return { activo: !existe, favoritos: nuevos };
}

export function eliminarFavorito(idProducto) {
  const clave = obtenerClaveActual();
  const id = String(idProducto);
  const nuevos = leerPorClave(clave).filter((item) => String(item.id) !== id);
  guardarPorClave(clave, nuevos);
  return nuevos;
}

export function limpiarFavoritos() {
  const clave = obtenerClaveActual();
  guardarPorClave(clave, []);
  return [];
}

/**
 * Al iniciar sesión, fusiona cualquier favorito marcado como invitado
 * con los favoritos del usuario autenticado para que no pierda su selección.
 */
export function fusionarFavoritosInvitadoConUsuario(usuarioId) {
  if (usuarioId === undefined || usuarioId === null) return;

  const favoritosInvitado = leerPorClave(CLAVE_FAVORITOS_INVITADO);
  if (favoritosInvitado.length === 0) return;

  const claveUsuario = `${PREFIJO_CLAVE_FAVORITOS}${usuarioId}`;
  const favoritosUsuario = leerPorClave(claveUsuario);
  const idsExistentes = new Set(favoritosUsuario.map((item) => String(item.id)));

  const combinados = [
    ...favoritosUsuario,
    ...favoritosInvitado.filter((item) => !idsExistentes.has(String(item.id))),
  ];

  guardarPorClave(claveUsuario, combinados);
  try {
    localStorage.removeItem(CLAVE_FAVORITOS_INVITADO);
  } catch {
    // Ignorar error de limpieza
  }
}
