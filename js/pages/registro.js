import { apiRequest, API_ENDPOINTS } from "../services/api.js";
import { mostrarNotificacion } from "../services/notificaciones.js";
import {
  configurarRutasNavegacion,
  obtenerRutaProyecto,
} from "../utils/rutas.js";
import {
  correoValido,
  nombreSinNumeros,
  soloDigitos,
} from "../utils/validaciones.js";

const LONGITUD_MIN_DOCUMENTO = 8;
const LONGITUD_MAX_DOCUMENTO = 15;
const LONGITUD_TELEFONO = 10;
const LONGITUD_MIN_CONTRASENA = 8;

async function cargarNotificaciones() {
  const contenedor = document.getElementById("notificaciones-container");
  if (!contenedor) return;

  const url = new URL("../../pages/notificaciones.html", import.meta.url);
  const respuesta = await fetch(url);

  if (!respuesta.ok) {
    throw new Error("No se pudo cargar el modal de notificaciones.");
  }

  contenedor.innerHTML = await respuesta.text();
}

await cargarNotificaciones();
configurarRutasNavegacion(document);

const formRegistro = document.getElementById("registroForm");
const inputNombre = document.getElementById("nombre");
const inputDocumento = document.getElementById("documento");
const inputTelefono = document.getElementById("telefono");
const inputEmail = document.getElementById("email");
const inputPassword = document.getElementById("password");
const inputConfirmPassword = document.getElementById("confirmPassword");
const inputTerminos = document.getElementById("terminos");
const btnEnviarRegistro = document.getElementById("btnEnviarRegistro");

const errorGeneral = document.getElementById("errorGeneralRegistro");
const erroresCampos = {
  nombre: document.getElementById("errorNombre"),
  documento: document.getElementById("errorDocumento"),
  telefono: document.getElementById("errorTelefono"),
  email: document.getElementById("errorEmail"),
  password: document.getElementById("errorPassword"),
  confirmPassword: document.getElementById("errorConfirmPassword"),
  terminos: document.getElementById("errorTerminos"),
};

function mostrarErrorGeneral(mensaje) {
  if (!errorGeneral) return;
  if (!mensaje) {
    errorGeneral.textContent = "";
    errorGeneral.hidden = true;
    return;
  }
  errorGeneral.textContent = mensaje;
  errorGeneral.hidden = false;
}

function mostrarErrorCampo(clave, input, mensaje) {
  const span = erroresCampos[clave];
  if (span) {
    span.textContent = mensaje || "";
    span.classList.toggle("visible", Boolean(mensaje));
  }
  if (input) {
    input.classList.toggle("input-invalido", Boolean(mensaje));
  }
}

function limpiarTodosLosErrores() {
  mostrarErrorGeneral("");
  mostrarErrorCampo("nombre", inputNombre, "");
  mostrarErrorCampo("documento", inputDocumento, "");
  mostrarErrorCampo("telefono", inputTelefono, "");
  mostrarErrorCampo("email", inputEmail, "");
  mostrarErrorCampo("password", inputPassword, "");
  mostrarErrorCampo("confirmPassword", inputConfirmPassword, "");
  mostrarErrorCampo("terminos", null, "");
}

/* ---------- Restricciones en tiempo real al escribir o pegar ---------- */

inputNombre?.addEventListener("input", () => {
  const sinNumeros = inputNombre.value.replace(/\d/g, "");
  if (sinNumeros !== inputNombre.value) {
    inputNombre.value = sinNumeros;
    mostrarErrorCampo(
      "nombre",
      inputNombre,
      "El nombre no puede contener números.",
    );
  } else {
    mostrarErrorCampo("nombre", inputNombre, "");
  }
  mostrarErrorGeneral("");
});

inputDocumento?.addEventListener("input", () => {
  const limpio = soloDigitos(inputDocumento.value, LONGITUD_MAX_DOCUMENTO);
  if (limpio !== inputDocumento.value) {
    inputDocumento.value = limpio;
    mostrarErrorCampo(
      "documento",
      inputDocumento,
      `El documento solo acepta números (máximo ${LONGITUD_MAX_DOCUMENTO} dígitos).`,
    );
  } else {
    mostrarErrorCampo("documento", inputDocumento, "");
  }
  mostrarErrorGeneral("");
});

inputTelefono?.addEventListener("input", () => {
  const limpio = soloDigitos(inputTelefono.value, LONGITUD_TELEFONO);
  if (limpio !== inputTelefono.value) {
    inputTelefono.value = limpio;
    mostrarErrorCampo(
      "telefono",
      inputTelefono,
      `El teléfono solo acepta números (máximo ${LONGITUD_TELEFONO} dígitos).`,
    );
  } else {
    mostrarErrorCampo("telefono", inputTelefono, "");
  }
  mostrarErrorGeneral("");
});

inputEmail?.addEventListener("input", () => {
  mostrarErrorCampo("email", inputEmail, "");
  mostrarErrorGeneral("");
});

inputPassword?.addEventListener("input", () => {
  mostrarErrorCampo("password", inputPassword, "");
  mostrarErrorGeneral("");
});

inputConfirmPassword?.addEventListener("input", () => {
  mostrarErrorCampo("confirmPassword", inputConfirmPassword, "");
  mostrarErrorGeneral("");
});

inputTerminos?.addEventListener("change", () => {
  mostrarErrorCampo("terminos", null, "");
  mostrarErrorGeneral("");
});

/* ---------- Validación completa del formulario ---------- */

function validarFormularioRegistro() {
  limpiarTodosLosErrores();

  const valNombre = inputNombre.value.trim().replace(/\s+/g, " ");
  const valDocumento = inputDocumento.value.trim();
  const valTelefono = inputTelefono.value.trim();
  const valEmail = inputEmail.value.trim().toLowerCase();
  const valPassword = inputPassword.value.trim();
  const valConfirmPassword = inputConfirmPassword.value.trim();

  const errores = [];

  if (!valNombre) {
    const msg = "Ingresa tu nombre completo.";
    mostrarErrorCampo("nombre", inputNombre, msg);
    errores.push(msg);
  } else if (/\d/.test(valNombre)) {
    const msg = "El nombre no debe contener números.";
    mostrarErrorCampo("nombre", inputNombre, msg);
    errores.push(msg);
  } else if (!nombreSinNumeros(valNombre)) {
    const msg =
      "Ingresa nombre y apellido válidos usando solo letras y espacios.";
    mostrarErrorCampo("nombre", inputNombre, msg);
    errores.push(msg);
  }

  if (!valDocumento) {
    const msg = "Ingresa tu documento de identidad.";
    mostrarErrorCampo("documento", inputDocumento, msg);
    errores.push(msg);
  } else if (!/^\d+$/.test(valDocumento)) {
    const msg = "El documento solo debe contener dígitos numéricos.";
    mostrarErrorCampo("documento", inputDocumento, msg);
    errores.push(msg);
  } else if (
    valDocumento.length < LONGITUD_MIN_DOCUMENTO ||
    valDocumento.length > LONGITUD_MAX_DOCUMENTO
  ) {
    const msg = `El documento debe tener entre ${LONGITUD_MIN_DOCUMENTO} y ${LONGITUD_MAX_DOCUMENTO} dígitos.`;
    mostrarErrorCampo("documento", inputDocumento, msg);
    errores.push(msg);
  }

  if (!valTelefono) {
    const msg = "Ingresa tu número de teléfono o celular.";
    mostrarErrorCampo("telefono", inputTelefono, msg);
    errores.push(msg);
  } else if (!/^\d{10}$/.test(valTelefono)) {
    const msg = `El teléfono debe contener exactamente ${LONGITUD_TELEFONO} dígitos numéricos.`;
    mostrarErrorCampo("telefono", inputTelefono, msg);
    errores.push(msg);
  }

  if (!valEmail) {
    const msg = "Ingresa tu correo electrónico.";
    mostrarErrorCampo("email", inputEmail, msg);
    errores.push(msg);
  } else if (!correoValido(valEmail)) {
    const msg =
      "Ingresa un correo electrónico válido con un dominio correcto (ej. nombre@gmail.com).";
    mostrarErrorCampo("email", inputEmail, msg);
    errores.push(msg);
  }

  if (!valPassword) {
    const msg = "Ingresa una contraseña.";
    mostrarErrorCampo("password", inputPassword, msg);
    errores.push(msg);
  } else if (valPassword.length < LONGITUD_MIN_CONTRASENA) {
    const msg = `La contraseña debe tener al menos ${LONGITUD_MIN_CONTRASENA} caracteres.`;
    mostrarErrorCampo("password", inputPassword, msg);
    errores.push(msg);
  }

  if (!valConfirmPassword) {
    const msg = "Confirma tu contraseña.";
    mostrarErrorCampo("confirmPassword", inputConfirmPassword, msg);
    errores.push(msg);
  } else if (valPassword !== valConfirmPassword) {
    const msg = "Las contraseñas no coinciden.";
    mostrarErrorCampo("confirmPassword", inputConfirmPassword, msg);
    errores.push(msg);
  }

  if (!inputTerminos?.checked) {
    const msg =
      "Debes aceptar la política de tratamiento de datos y los términos de uso.";
    mostrarErrorCampo("terminos", null, msg);
    errores.push(msg);
  }

  if (errores.length > 0) {
    mostrarErrorGeneral(errores[0]);
    return null;
  }

  return {
    nombre: valNombre,
    documento: valDocumento,
    telefono: valTelefono,
    correo: valEmail,
    contrasena: valPassword,
  };
}

if (formRegistro) {
  formRegistro.addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const datosRegistro = validarFormularioRegistro();
    if (!datosRegistro) return;

    if (btnEnviarRegistro) btnEnviarRegistro.disabled = true;

    try {
      await apiRequest(API_ENDPOINTS.registro, {
        method: "POST",
        body: JSON.stringify(datosRegistro),
      });

      await mostrarNotificacion({
        tipo: "exito",
        titulo: "¡Registro exitoso!",
        mensaje:
          "Tu cuenta ha sido creada correctamente. Ahora puedes iniciar sesión.",
      });

      formRegistro.reset();
      limpiarTodosLosErrores();

      window.location.href = new URL(
        "pages/login.html",
        obtenerRutaProyecto(),
      ).href;
    } catch (error) {
      mostrarErrorGeneral(
        error.message ||
          "No se pudo completar el registro. Verifica tus datos e inténtalo nuevamente.",
      );
    } finally {
      if (btnEnviarRegistro) btnEnviarRegistro.disabled = false;
    }
  });
}

const btnOjo = document.getElementById("togglePasswordBtn");

if (btnOjo && inputPassword) {
  btnOjo.addEventListener("click", () => {
    inputPassword.type =
      inputPassword.type === "password" ? "text" : "password";
  });
}
