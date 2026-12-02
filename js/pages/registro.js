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

const REGLAS_REGISTRO = {
  minDocumento: 8,
  maxDocumento: 15,
  longitudTelefono: 10,
  minContrasena: 8,
};

/* ---------- 1. Carga de fragmento de notificaciones ---------- */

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

/* ---------- 2. Validadores puros (sin acceso al DOM) ---------- */

function validarNombre(valor) {
  if (!valor) return "Ingresa tu nombre completo.";
  if (/\d/.test(valor)) return "El nombre no admite números.";
  if (!nombreSinNumeros(valor)) return "Ingresa nombre y apellido.";
  return "";
}

function validarDocumento(valor) {
  if (!valor) return "Campo obligatorio.";
  if (!/^\d+$/.test(valor)) return "Solo dígitos numéricos.";
  if (
    valor.length < REGLAS_REGISTRO.minDocumento ||
    valor.length > REGLAS_REGISTRO.maxDocumento
  ) {
    return `${REGLAS_REGISTRO.minDocumento} a ${REGLAS_REGISTRO.maxDocumento} dígitos.`;
  }
  return "";
}

function validarTelefono(valor) {
  if (!valor) return "Campo obligatorio.";
  if (!/^\d{10}$/.test(valor)) {
    return `Exactamente ${REGLAS_REGISTRO.longitudTelefono} dígitos.`;
  }
  return "";
}

function validarCorreo(valor) {
  if (!valor) return "Ingresa tu correo electrónico.";
  if (!correoValido(valor)) return "Correo o dominio inválido.";
  return "";
}

function validarContrasena(valor) {
  if (!valor) return "Campo obligatorio.";
  if (valor.length < REGLAS_REGISTRO.minContrasena) {
    return `Mínimo ${REGLAS_REGISTRO.minContrasena} caracteres.`;
  }
  return "";
}

function validarConfirmacion(contrasena, confirmacion) {
  if (!confirmacion) return "Confirma tu contraseña.";
  if (contrasena !== confirmacion) return "No coinciden.";
  return "";
}

function validarTerminos(aceptado) {
  return aceptado ? "" : "Debes aceptar los términos y la política de datos.";
}

function validarDatosRegistro(datos) {
  return {
    nombre: validarNombre(datos.nombre),
    documento: validarDocumento(datos.documento),
    telefono: validarTelefono(datos.telefono),
    email: validarCorreo(datos.correo),
    password: validarContrasena(datos.contrasena),
    confirmPassword: validarConfirmacion(
      datos.contrasena,
      datos.confirmPassword,
    ),
    terminos: validarTerminos(datos.terminos),
  };
}

/* ---------- 3. Renderizado de errores en el DOM ---------- */

function obtenerReferenciasDOM() {
  return {
    form: document.getElementById("registroForm"),
    btnEnviar: document.getElementById("btnEnviarRegistro"),
    btnOjo: document.getElementById("togglePasswordBtn"),
    inputs: {
      nombre: document.getElementById("nombre"),
      documento: document.getElementById("documento"),
      telefono: document.getElementById("telefono"),
      email: document.getElementById("email"),
      password: document.getElementById("password"),
      confirmPassword: document.getElementById("confirmPassword"),
      terminos: document.getElementById("terminos"),
    },
    errores: {
      nombre: document.getElementById("errorNombre"),
      documento: document.getElementById("errorDocumento"),
      telefono: document.getElementById("errorTelefono"),
      email: document.getElementById("errorEmail"),
      password: document.getElementById("errorPassword"),
      confirmPassword: document.getElementById("errorConfirmPassword"),
      terminos: document.getElementById("errorTerminos"),
    },
  };
}

function mostrarErrorCampo(dom, clave, mensaje) {
  const span = dom.errores[clave];
  const input = clave === "terminos" ? null : dom.inputs[clave];

  if (span) {
    span.textContent = mensaje || "";
    span.classList.toggle("visible", Boolean(mensaje));
  }
  if (input) {
    input.classList.toggle("input-invalido", Boolean(mensaje));
  }
}

function limpiarTodosLosErrores(dom) {
  Object.keys(dom.errores).forEach((clave) =>
    mostrarErrorCampo(dom, clave, ""),
  );
}

function leerValoresFormulario(inputs) {
  return {
    nombre: inputs.nombre.value.trim().replace(/\s+/g, " "),
    documento: inputs.documento.value.trim(),
    telefono: inputs.telefono.value.trim(),
    correo: inputs.email.value.trim().toLowerCase(),
    contrasena: inputs.password.value.trim(),
    confirmPassword: inputs.confirmPassword.value.trim(),
    terminos: Boolean(inputs.terminos?.checked),
  };
}

/* ---------- 4. Interacción y envío al backend ---------- */

function vincularRestriccionesEnVivo(dom) {
  const { inputs } = dom;

  inputs.nombre?.addEventListener("input", () => {
    const sinNumeros = inputs.nombre.value.replace(/\d/g, "");
    if (sinNumeros !== inputs.nombre.value) {
      inputs.nombre.value = sinNumeros;
      mostrarErrorCampo(dom, "nombre", "El nombre no admite números.");
    } else {
      mostrarErrorCampo(dom, "nombre", "");
    }
  });

  inputs.documento?.addEventListener("input", () => {
    const limpio = soloDigitos(
      inputs.documento.value,
      REGLAS_REGISTRO.maxDocumento,
    );
    if (limpio !== inputs.documento.value) {
      inputs.documento.value = limpio;
      mostrarErrorCampo(
        dom,
        "documento",
        `Solo números (máx. ${REGLAS_REGISTRO.maxDocumento}).`,
      );
    } else {
      mostrarErrorCampo(dom, "documento", "");
    }
  });

  inputs.telefono?.addEventListener("input", () => {
    const limpio = soloDigitos(
      inputs.telefono.value,
      REGLAS_REGISTRO.longitudTelefono,
    );
    if (limpio !== inputs.telefono.value) {
      inputs.telefono.value = limpio;
      mostrarErrorCampo(
        dom,
        "telefono",
        `Solo números (máx. ${REGLAS_REGISTRO.longitudTelefono}).`,
      );
    } else {
      mostrarErrorCampo(dom, "telefono", "");
    }
  });

  ["email", "password", "confirmPassword"].forEach((clave) => {
    inputs[clave]?.addEventListener("input", () => {
      mostrarErrorCampo(dom, clave, "");
    });
  });

  inputs.terminos?.addEventListener("change", () => {
    mostrarErrorCampo(dom, "terminos", "");
  });
}

function vincularToggleContrasena(dom) {
  if (!dom.btnOjo || !dom.inputs.password) return;

  dom.btnOjo.addEventListener("click", () => {
    dom.inputs.password.type =
      dom.inputs.password.type === "password" ? "text" : "password";
  });
}

async function manejarEnvioRegistro(dom, evento) {
  evento.preventDefault();
  limpiarTodosLosErrores(dom);

  const valores = leerValoresFormulario(dom.inputs);
  const resultados = validarDatosRegistro(valores);

  let hayErrores = false;
  Object.entries(resultados).forEach(([clave, mensaje]) => {
    if (mensaje) {
      hayErrores = true;
      mostrarErrorCampo(dom, clave, mensaje);
    }
  });

  if (hayErrores) return;

  if (dom.btnEnviar) dom.btnEnviar.disabled = true;

  try {
    await apiRequest(API_ENDPOINTS.registro, {
      method: "POST",
      body: JSON.stringify({
        nombre: valores.nombre,
        documento: valores.documento,
        telefono: valores.telefono,
        correo: valores.correo,
        contrasena: valores.contrasena,
      }),
    });

    await mostrarNotificacion({
      tipo: "exito",
      titulo: "¡Registro exitoso!",
      mensaje:
        "Tu cuenta ha sido creada correctamente. Ahora puedes iniciar sesión.",
    });

    dom.form.reset();
    limpiarTodosLosErrores(dom);

    window.location.href = new URL(
      "pages/login.html",
      obtenerRutaProyecto(),
    ).href;
  } catch (error) {
    await mostrarNotificacion({
      tipo: "error",
      titulo: "No se pudo completar el registro",
      mensaje: error.message,
    });
  } finally {
    if (dom.btnEnviar) dom.btnEnviar.disabled = false;
  }
}

async function inicializarRegistro() {
  await cargarNotificaciones();
  configurarRutasNavegacion(document);

  const dom = obtenerReferenciasDOM();
  if (!dom.form) return;

  vincularRestriccionesEnVivo(dom);
  vincularToggleContrasena(dom);
  dom.form.addEventListener("submit", (evento) =>
    manejarEnvioRegistro(dom, evento),
  );
}

inicializarRegistro();
