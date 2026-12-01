import { obtenerSesion } from "./auth.js";
import { obtenerRutaProyecto } from "../utils/rutas.js";

export function obtenerUrlLogin() {
  return new URL("pages/login.html", obtenerRutaProyecto()).href;
}

export function protegerRuta(rolesPermitidos = []) {
  const sesion = obtenerSesion();

  // Verificar que exista una sesión válida (token + usuario).
  if (!sesion || !sesion.usuario) {
    window.location.replace(obtenerUrlLogin());
    return false;
  }

  if (
    rolesPermitidos.length > 0 &&
    !rolesPermitidos.includes(sesion.usuario.rol)
  ) {
    window.location.replace(obtenerUrlLogin());
    return false;
  }

  return true;
}
