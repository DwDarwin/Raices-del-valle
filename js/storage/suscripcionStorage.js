export const CLAVE_SUSCRIPCIONES_USUARIOS = "rdv:suscripciones-usuarios";
export const EVENTO_SUSCRIPCION_ACTUALIZADA = "rdv:suscripcion-actualizada";
export const CODIGO_DESCUENTO = "RAICES5";
export const PORCENTAJE_DESCUENTO = 0.05;

function obtenerClaveUsuario(usuario) {
  if (!usuario) return null;
  if (usuario.id !== undefined && usuario.id !== null) {
    return `id:${String(usuario.id)}`;
  }
  const correo = String(usuario.correo || usuario.email || "")
    .trim()
    .toLowerCase();
  return correo ? `mail:${correo}` : null;
}

function leerMapaSuscripciones() {
  try {
    const crudo = localStorage.getItem(CLAVE_SUSCRIPCIONES_USUARIOS);
    if (!crudo) return {};
    const parsed = JSON.parse(crudo);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch (error) {
    console.error("No se pudieron leer las suscripciones:", error);
    return {};
  }
}

function guardarMapaSuscripciones(mapa) {
  try {
    localStorage.setItem(CLAVE_SUSCRIPCIONES_USUARIOS, JSON.stringify(mapa));
    document.dispatchEvent(new CustomEvent(EVENTO_SUSCRIPCION_ACTUALIZADA));
    return true;
  } catch (error) {
    console.error("No se pudieron guardar las suscripciones:", error);
    return false;
  }
}

export function obtenerSuscripcionUsuario(usuario) {
  const clave = obtenerClaveUsuario(usuario);
  if (!clave) return null;

  const mapa = leerMapaSuscripciones();
  if (mapa[clave]) return mapa[clave];

  const correo = String(usuario?.correo || usuario?.email || "")
    .trim()
    .toLowerCase();
  if (correo) {
    const coincidencia = Object.values(mapa).find(
      (item) => String(item?.correo || "").toLowerCase() === correo,
    );
    if (coincidencia) return coincidencia;
  }

  return null;
}

export function registrarSuscripcionUsuario(usuario) {
  const clave = obtenerClaveUsuario(usuario);
  if (!clave) {
    return { creada: false, suscripcion: null };
  }

  const existente = obtenerSuscripcionUsuario(usuario);
  if (existente) {
    return { creada: false, suscripcion: existente };
  }

  const correo = String(usuario?.correo || usuario?.email || "")
    .trim()
    .toLowerCase();

  const nueva = {
    usuarioId: usuario?.id ?? null,
    correo,
    codigoDescuento: CODIGO_DESCUENTO,
    suscritoEn: new Date().toISOString(),
    usado: false,
    usadoEn: null,
  };

  const mapa = leerMapaSuscripciones();
  mapa[clave] = nueva;

  const ok = guardarMapaSuscripciones(mapa);
  return { creada: ok, suscripcion: ok ? nueva : null };
}

export function puedeUsarCuponUsuario(usuario) {
  if (!usuario) {
    return {
      permitido: false,
      motivo: "Inicia sesión y suscríbete en el footer para activar tu cupón.",
    };
  }

  const suscripcion = obtenerSuscripcionUsuario(usuario);
  if (!suscripcion) {
    return {
      permitido: false,
      motivo: "Suscríbete en el footer para activar tu cupón de bienvenida.",
    };
  }

  if (suscripcion.usado) {
    return {
      permitido: false,
      motivo: "Ya utilizaste tu cupón de bienvenida en una compra anterior.",
    };
  }

  return { permitido: true, suscripcion };
}

export function marcarCuponUsadoUsuario(usuario) {
  const clave = obtenerClaveUsuario(usuario);
  if (!clave) return false;

  const mapa = leerMapaSuscripciones();
  const registro = mapa[clave] || obtenerSuscripcionUsuario(usuario);
  if (!registro) return false;

  const claveReal =
    Object.keys(mapa).find((k) => mapa[k] === registro) || clave;

  mapa[claveReal] = {
    ...registro,
    usado: true,
    usadoEn: new Date().toISOString(),
  };

  return guardarMapaSuscripciones(mapa);
}
