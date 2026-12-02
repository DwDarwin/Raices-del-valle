const PREFIJO_CLAVE_ENTREGA = "raices_entrega_usuario_";

function obtenerClaveEntrega(usuarioId) {
  if (!usuarioId) return null;
  return `${PREFIJO_CLAVE_ENTREGA}${usuarioId}`;
}

export function obtenerDatosEntregaUsuario(usuarioId) {
  const clave = obtenerClaveEntrega(usuarioId);
  if (!clave) {
    return { ciudad: "", direccion: "" };
  }

  try {
    const crudo = localStorage.getItem(clave);
    if (!crudo) return { ciudad: "", direccion: "" };

    const datos = JSON.parse(crudo);
    return {
      ciudad: String(datos?.ciudad || "").trim(),
      direccion: String(datos?.direccion || "").trim(),
    };
  } catch {
    return { ciudad: "", direccion: "" };
  }
}

export function guardarDatosEntregaUsuario(usuarioId, { ciudad = "", direccion = "" } = {}) {
  const clave = obtenerClaveEntrega(usuarioId);
  if (!clave) return;

  const datosLimpios = {
    ciudad: String(ciudad || "").trim(),
    direccion: String(direccion || "").trim(),
  };

  try {
    localStorage.setItem(clave, JSON.stringify(datosLimpios));
  } catch (error) {
    console.warn("No se pudo guardar la referencia de entrega local:", error);
  }
}
