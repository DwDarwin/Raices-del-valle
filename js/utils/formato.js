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

/**
 * Calcula la fecha estimada de entrega (viernes) en zona horaria UTC-5 (America/Lima):
 * - Antes del miércoles a las 6:00 p. m. -> viernes de la misma semana.
 * - Desde el miércoles a las 6:00 p. m. en adelante (jueves, viernes, sábado) -> viernes de la semana siguiente.
 */
export function calcularFechaEntregaEstimada(fechaBase = new Date()) {
  const fecha = normalizarFechaEntrada(fechaBase);
  if (Number.isNaN(fecha.getTime())) {
    return "próximo viernes";
  }

  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA_LOCAL,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(fecha);

  const obtenerParte = (tipo) =>
    Number(partes.find((parte) => parte.type === tipo)?.value || 0);

  const anio = obtenerParte("year");
  const mes = obtenerParte("month");
  const dia = obtenerParte("day");
  const hora = obtenerParte("hour") % 24;

  const fechaCalendario = new Date(Date.UTC(anio, mes - 1, dia, 12, 0, 0));
  const diaSemana = fechaCalendario.getUTCDay();

  const pasoCorteMiercoles =
    (diaSemana === 3 && hora >= 18) || diaSemana === 4 || diaSemana === 5;

  let diasHastaViernes = (5 - diaSemana + 7) % 7;
  if (pasoCorteMiercoles) {
    diasHastaViernes += 7;
  }

  fechaCalendario.setUTCDate(fechaCalendario.getUTCDate() + diasHastaViernes);

  return new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(fechaCalendario);
}
