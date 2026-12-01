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
