export const ZONA_HORARIA_LOCAL = "America/Lima";

const PATRON_ISO_SIN_ZONA =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;

export function formatearMoneda(valor) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number(valor) || 0);
}

export function formatearValorCompacto(valor) {
  return "$" + Math.round(Number(valor) || 0).toLocaleString("es-CO") + "K";
}

function normalizarFechaEntrada(fechaEntrada) {
  if (fechaEntrada instanceof Date) {
    return fechaEntrada;
  }

  if (typeof fechaEntrada === "string") {
    const texto = fechaEntrada.trim();
    if (PATRON_ISO_SIN_ZONA.test(texto)) {
      return new Date(`${texto.replace(" ", "T")}Z`);
    }
    return new Date(texto);
  }

  return new Date(fechaEntrada);
}

export function formatearFecha(fechaEntrada) {
  if (!fechaEntrada) return "-";

  const fecha = normalizarFechaEntrada(fechaEntrada);

  if (Number.isNaN(fecha.getTime())) {
    return String(fechaEntrada);
  }

  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: ZONA_HORARIA_LOCAL,
  }).format(fecha);
}
