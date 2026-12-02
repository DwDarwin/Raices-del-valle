const DOMINIOS_MAL_ESCRITOS = new Set([
  "gmial.com",
  "gamil.com",
  "gmal.com",
  "gnail.com",
  "gmai.com",
  "gmail.con",
  "gmail.cmo",
  "gmail.comm",
  "gmail.cm",
  "hotmial.com",
  "hotmal.com",
  "hotmail.con",
  "hotmail.cmo",
  "outlok.com",
  "outlook.con",
  "yaho.com",
  "yahoo.con",
  "icloud.con",
]);

const TLDS_INVALIDOS = new Set(["con", "cmo", "comm", "cm", "or", "nt"]);

export function campoRequerido(valor) {
  return String(valor ?? "").trim().length > 0;
}

export function nombreSinNumeros(valor) {
  const limpio = String(valor ?? "").trim().replace(/\s+/g, " ");
  if (!limpio) return false;
  if (/\d/.test(limpio)) return false;
  return /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:\s+[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)+$/.test(limpio);
}

export function soloDigitos(valor, longitudMaxima) {
  const limpio = String(valor ?? "").replace(/\D/g, "");
  return typeof longitudMaxima === "number"
    ? limpio.slice(0, longitudMaxima)
    : limpio;
}

/**
 * Permite cédula colombiana (C.C. / C.E., 6 a 10 dígitos) y pasaporte
 * extranjero (alfanumérico, 6 a 15 caracteres, mayúsculas).
 */
export function limpiarDocumento(valor, longitudMaxima = 15) {
  return String(valor ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, longitudMaxima);
}

export function validarDocumentoIdentidad(valor) {
  const limpio = limpiarDocumento(valor);
  if (!limpio) return "Campo obligatorio.";
  if (limpio.length < 6 || limpio.length > 15) {
    return "6 a 15 caracteres (C.C., C.E. o pasaporte).";
  }

  const cantidadDigitos = (limpio.match(/\d/g) || []).length;
  if (cantidadDigitos < 4) {
    return "Ingresa una cédula o pasaporte válido.";
  }

  return "";
}

/**
 * Permite un "+" opcional al inicio, dígitos y espacios para legibilidad.
 */
export function limpiarTelefono(valor) {
  const texto = String(valor ?? "");
  const tieneMas = texto.trimStart().startsWith("+");
  const soloContenido = texto.replace(/[^\d\s]/g, "").replace(/\s{2,}/g, " ");
  const digitos = soloContenido.replace(/\D/g, "").slice(0, 15);

  if (!tieneMas) {
    return soloContenido.replace(/^\s+/, "").slice(0, 18);
  }

  // Reconstruir respetando espacios razonables pero limitando a 15 dígitos
  let contador = 0;
  let resultado = "+";
  for (const ch of soloContenido.replace(/^\s+/, "")) {
    if (/\d/.test(ch)) {
      if (contador >= 15) break;
      contador += 1;
      resultado += ch;
    } else if (ch === " " && resultado.length > 1 && !resultado.endsWith(" ")) {
      resultado += ch;
    }
  }

  return digitos.length === 0 ? "+" : resultado.slice(0, 19);
}

/**
 * Valida celular de Colombia (10 dígitos iniciando en 3, con o sin +57)
 * o número internacional E.164 (+código seguido de 8 a 15 dígitos).
 */
export function validarTelefonoContacto(valor) {
  const texto = String(valor ?? "").trim();
  if (!texto) return "Campo obligatorio.";

  const compacto = texto.replace(/[\s()-]/g, "");

  if (compacto.startsWith("+")) {
    const digitos = compacto.slice(1);
    if (!/^\d+$/.test(digitos)) {
      return "Solo números y prefijo + opcional.";
    }

    if (digitos.startsWith("57")) {
      const local = digitos.slice(2);
      if (!/^3\d{9}$/.test(local)) {
        return "Celular Colombia: +57 y 10 dígitos (inicia en 3).";
      }
      return "";
    }

    if (!/^[1-9]\d{7,14}$/.test(digitos)) {
      return "Usa +código y 8 a 15 dígitos.";
    }

    return "";
  }

  if (!/^\d+$/.test(compacto)) {
    return "Solo números o +código internacional.";
  }

  if (/^3\d{9}$/.test(compacto)) {
    return "";
  }

  if (/^573\d{9}$/.test(compacto)) {
    return "";
  }

  if (compacto.length === 10) {
    return "Inicia en 3 (Colombia) o usa +código.";
  }

  return "10 dígitos (Colombia) o +código internacional.";
}

/**
 * Normaliza el teléfono al formato internacional estándar:
 * - 3001234567 / 573001234567 -> +573001234567
 * - +51 987 654 321 -> +51987654321
 */
export function normalizarTelefonoParaEnvio(valor) {
  const compacto = String(valor ?? "").replace(/[\s()-]/g, "");
  if (!compacto) return "";

  if (compacto.startsWith("+")) {
    return `+${compacto.slice(1).replace(/\D/g, "")}`;
  }

  const digitos = compacto.replace(/\D/g, "");
  if (/^3\d{9}$/.test(digitos)) {
    return `+57${digitos}`;
  }
  if (/^573\d{9}$/.test(digitos)) {
    return `+${digitos}`;
  }

  return digitos;
}

export function correoValido(correo) {
  const limpio = String(correo ?? "").trim().toLowerCase();

  if (!limpio || limpio.length > 100 || /\s/.test(limpio)) {
    return false;
  }

  const partes = limpio.split("@");
  if (partes.length !== 2) return false;

  const [local, dominio] = partes;
  if (!local || !dominio) return false;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) {
    return false;
  }
  if (!/^[a-z0-9._%+-]+$/.test(local)) return false;

  if (
    dominio.startsWith(".") ||
    dominio.endsWith(".") ||
    dominio.includes("..")
  ) {
    return false;
  }

  if (DOMINIOS_MAL_ESCRITOS.has(dominio)) return false;

  const etiquetasDominio = dominio.split(".");
  if (etiquetasDominio.length < 2) return false;

  const tld = etiquetasDominio[etiquetasDominio.length - 1];
  if (!/^[a-z]{2,12}$/.test(tld) || TLDS_INVALIDOS.has(tld)) {
    return false;
  }

  const nombreDominio = etiquetasDominio[0];
  if (!nombreDominio || nombreDominio.length < 2) return false;

  return etiquetasDominio.every(
    (etiqueta) =>
      /^[a-z0-9-]+$/.test(etiqueta) &&
      !etiqueta.startsWith("-") &&
      !etiqueta.endsWith("-"),
  );
}
