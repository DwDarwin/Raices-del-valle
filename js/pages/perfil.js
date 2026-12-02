import {
  obtenerUsuario,
  obtenerToken,
  guardarSesion,
  cerrarSesion,
} from "../services/auth.js";
import { apiRequest, API_ENDPOINTS } from "../services/api.js";
import { obtenerUrlLogin, protegerRuta } from "../services/Autorizacion.js";
import {
  guardarDatosEntregaUsuario,
  obtenerDatosEntregaUsuario,
} from "../storage/entregaStorage.js";
import {
  limpiarTelefono,
  nombreSinNumeros,
  normalizarTelefonoParaEnvio,
  validarTelefonoContacto,
} from "../utils/validaciones.js";

function obtenerIniciales(nombre = "") {
  const partes = nombre.trim().split(/\s+/);
  if (!partes[0]) return "US";

  let iniciales = partes[0].charAt(0).toUpperCase();
  if (partes.length > 1) {
    iniciales += partes[1].charAt(0).toUpperCase();
  }
  return iniciales;
}

function activarTab(nombreTab) {
  document.querySelectorAll(".perfil-tab-btn").forEach((btn) => {
    btn.classList.toggle("activo", btn.dataset.tab === nombreTab);
  });

  document.querySelectorAll(".perfil-panel").forEach((panel) => {
    panel.classList.toggle("activo", panel.id === `panel-${nombreTab}`);
  });
}

function mostrarEstadoFormulario(elemento, mensaje, tipo = "exito") {
  if (!elemento) return;
  elemento.textContent = mensaje;
  elemento.className = `perfil-estado ${tipo}`;
  elemento.hidden = !mensaje;
}

function establecerEstadoBoton(boton, texto, deshabilitado) {
  if (!boton) return;
  boton.disabled = deshabilitado;
  boton.textContent = texto;
}

function cargarDatosEnVista(usuario, datosEntrega) {
  const nombre = usuario.nombre || "Usuario";
  const correo = usuario.correo || "Sin correo registrado";
  const documento = usuario.documento || "No registrado";
  const telefono = usuario.telefono || "No registrado";
  const ciudad = datosEntrega?.ciudad || "";
  const direccion = datosEntrega?.direccion || "";
  const esAdmin = String(usuario.rol || "").toUpperCase() === "ADMIN";

  document.getElementById("perfilAvatarGrande").textContent =
    obtenerIniciales(nombre);
  document.getElementById("perfilResumenNombre").textContent = nombre;
  document.getElementById("perfilResumenCorreo").textContent = correo;

  const badgeRol = document.getElementById("perfilRolBadge");
  if (badgeRol) {
    badgeRol.hidden = !esAdmin;
  }

  // Vista lectura
  document.getElementById("verPerfilNombre").textContent = nombre;
  document.getElementById("verPerfilDocumento").textContent = documento;
  document.getElementById("verPerfilCorreo").textContent = correo;
  document.getElementById("verPerfilTelefono").textContent = telefono;
  document.getElementById("verPerfilCiudad").textContent =
    ciudad || "Sin registrar";
  document.getElementById("verPerfilDireccion").textContent =
    direccion || "Sin registrar";

  // Campos de edición
  document.getElementById("perfilNombre").value = usuario.nombre || "";
  document.getElementById("perfilDocumento").value = usuario.documento || "";
  document.getElementById("perfilCorreo").value = usuario.correo || "";
  document.getElementById("perfilTelefono").value = usuario.telefono || "";
  document.getElementById("perfilCiudad").value = ciudad;
  document.getElementById("perfilDireccion").value = direccion;
}

function alternarModoEdicion(enEdicion) {
  const vista = document.getElementById("vistaDatosPerfil");
  const formulario = document.getElementById("formDatosPerfil");
  const btnEditar = document.getElementById("btnActivarEdicion");

  if (vista) vista.hidden = enEdicion;
  if (formulario) formulario.hidden = !enEdicion;
  if (btnEditar) btnEditar.hidden = enEdicion;

  if (enEdicion) {
    document.getElementById("perfilNombre")?.focus();
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  if (!protegerRuta()) {
    return;
  }

  let usuarioActivo = obtenerUsuario();
  const token = obtenerToken();
  const usuarioId = usuarioActivo.id;

  const estadoDatos = document.getElementById("estadoDatosPerfil");
  const estadoContrasena = document.getElementById("estadoContrasenaPerfil");
  const btnActivarEdicion = document.getElementById("btnActivarEdicion");
  const btnCancelarEdicion = document.getElementById("btnCancelarEdicion");
  const btnGuardarPerfil = document.getElementById("btnGuardarPerfil");
  const btnActualizarContrasena = document.getElementById(
    "btnActualizarContrasena",
  );
  const inputNombre = document.getElementById("perfilNombre");
  const inputTelefono = document.getElementById("perfilTelefono");
  const inputCiudad = document.getElementById("perfilCiudad");
  const inputDireccion = document.getElementById("perfilDireccion");

  if (!usuarioId) {
    cerrarSesion();
    window.location.replace(obtenerUrlLogin());
    return;
  }

  let datosEntrega = obtenerDatosEntregaUsuario(usuarioId);
  cargarDatosEnVista(usuarioActivo, datosEntrega);

  try {
    const usuarioServidor = await apiRequest(
      `${API_ENDPOINTS.usuarios}/${usuarioId}`,
    );

    usuarioActivo = {
      ...usuarioActivo,
      ...usuarioServidor,
    };

    guardarSesion(token, usuarioActivo);
    cargarDatosEnVista(usuarioActivo, datosEntrega);
  } catch (error) {
    console.error("Error al consultar el perfil:", error);

    if (error.status === 401) {
      cerrarSesion();
      window.location.replace(obtenerUrlLogin());
      return;
    }

    mostrarEstadoFormulario(
      estadoDatos,
      error.message || "No fue posible sincronizar tus datos.",
      "error",
    );
  }

  const params = new URLSearchParams(window.location.search);
  const tabInicial = params.get("tab");
  if (tabInicial === "seguridad" || tabInicial === "datos") {
    activarTab(tabInicial);
  }

  document.querySelectorAll(".perfil-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activarTab(btn.dataset.tab);
    });
  });

  btnActivarEdicion?.addEventListener("click", () => {
    mostrarEstadoFormulario(estadoDatos, "");
    cargarDatosEnVista(usuarioActivo, datosEntrega);
    alternarModoEdicion(true);
  });

  btnCancelarEdicion?.addEventListener("click", () => {
    mostrarEstadoFormulario(estadoDatos, "");
    cargarDatosEnVista(usuarioActivo, datosEntrega);
    alternarModoEdicion(false);
  });

  inputNombre?.addEventListener("input", () => {
    const sinNumeros = inputNombre.value.replace(/\d/g, "");
    if (sinNumeros !== inputNombre.value) {
      inputNombre.value = sinNumeros;
    }
  });

  inputTelefono?.addEventListener("input", () => {
    const limpio = limpiarTelefono(inputTelefono.value);
    if (limpio !== inputTelefono.value) {
      inputTelefono.value = limpio;
    }
  });

  document.querySelectorAll(".toggle-pass-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.target);
      const icono = btn.querySelector("i");
      const esPassword = input.type === "password";

      input.type = esPassword ? "text" : "password";
      icono.className = esPassword ? "bx bx-hide" : "bx bx-show";
    });
  });

  const formDatos = document.getElementById("formDatosPerfil");

  formDatos?.addEventListener("submit", async (e) => {
    e.preventDefault();
    mostrarEstadoFormulario(estadoDatos, "");

    const nombre = inputNombre.value.trim().replace(/\s+/g, " ");
    const telefonoIngresado = inputTelefono.value.trim();
    const ciudad = inputCiudad.value.trim();
    const direccion = inputDireccion.value.trim();
    const correo = usuarioActivo.correo;

    if (!nombreSinNumeros(nombre)) {
      mostrarEstadoFormulario(
        estadoDatos,
        "Ingresa tu nombre y apellido sin números.",
        "error",
      );
      return;
    }

    const errorTelefono = validarTelefonoContacto(telefonoIngresado);
    if (errorTelefono) {
      mostrarEstadoFormulario(estadoDatos, errorTelefono, "error");
      return;
    }

    const telefono = normalizarTelefonoParaEnvio(telefonoIngresado);

    establecerEstadoBoton(btnGuardarPerfil, "Guardando...", true);

    try {
      const usuarioActualizado = await apiRequest(
        `${API_ENDPOINTS.usuarios}/${usuarioId}`,
        {
          method: "PUT",
          body: JSON.stringify({ nombre, telefono, correo }),
        },
      );

      usuarioActivo = {
        ...usuarioActivo,
        ...usuarioActualizado,
        nombre,
        telefono,
      };

      guardarSesion(token, usuarioActivo);
      guardarDatosEntregaUsuario(usuarioId, { ciudad, direccion });
      datosEntrega = obtenerDatosEntregaUsuario(usuarioId);

      cargarDatosEnVista(usuarioActivo, datosEntrega);
      alternarModoEdicion(false);
      establecerEstadoBoton(btnGuardarPerfil, "Guardar cambios", false);

      mostrarEstadoFormulario(
        estadoDatos,
        "Tus datos personales se actualizaron correctamente.",
        "exito",
      );
    } catch (error) {
      console.error("Error al actualizar el perfil:", error);
      establecerEstadoBoton(btnGuardarPerfil, "Guardar cambios", false);

      if (error.status === 401) {
        cerrarSesion();
        window.location.replace(obtenerUrlLogin());
        return;
      }

      mostrarEstadoFormulario(
        estadoDatos,
        error.message || "Ocurrió un error al guardar tus datos.",
        "error",
      );
    }
  });

  const formPassword = document.getElementById("formCambiarContrasena");

  formPassword?.addEventListener("submit", async (e) => {
    e.preventDefault();
    mostrarEstadoFormulario(estadoContrasena, "");

    const actual = document.getElementById("contrasenaActual").value;
    const nueva = document.getElementById("contrasenaNueva").value;
    const confirmar = document.getElementById("contrasenaConfirmar").value;

    if (!actual || !nueva || !confirmar) {
      mostrarEstadoFormulario(
        estadoContrasena,
        "Completa todos los campos de contraseña.",
        "error",
      );
      return;
    }

    if (nueva.length < 8) {
      mostrarEstadoFormulario(
        estadoContrasena,
        "La nueva contraseña debe tener al menos 8 caracteres.",
        "error",
      );
      return;
    }

    if (nueva !== confirmar) {
      mostrarEstadoFormulario(
        estadoContrasena,
        "La confirmación no coincide con la nueva contraseña.",
        "error",
      );
      return;
    }

    establecerEstadoBoton(btnActualizarContrasena, "Actualizando...", true);

    try {
      await apiRequest(`${API_ENDPOINTS.usuarios}/${usuarioId}/contrasena`, {
        method: "PATCH",
        body: JSON.stringify({
          contrasenaActual: actual,
          contrasenaNueva: nueva,
        }),
      });

      formPassword.reset();
      establecerEstadoBoton(
        btnActualizarContrasena,
        "Contraseña actualizada",
        false,
      );
      mostrarEstadoFormulario(
        estadoContrasena,
        "Tu contraseña se cambió correctamente.",
        "exito",
      );

      window.setTimeout(() => {
        establecerEstadoBoton(
          btnActualizarContrasena,
          "Actualizar contraseña",
          false,
        );
      }, 2400);
    } catch (error) {
      console.error("Error al cambiar la contraseña:", error);
      establecerEstadoBoton(
        btnActualizarContrasena,
        "Actualizar contraseña",
        false,
      );

      if (error.status === 401) {
        cerrarSesion();
        window.location.replace(obtenerUrlLogin());
        return;
      }

      mostrarEstadoFormulario(
        estadoContrasena,
        error.message || "Verifica los datos e inténtalo nuevamente.",
        "error",
      );
    }
  });
});
