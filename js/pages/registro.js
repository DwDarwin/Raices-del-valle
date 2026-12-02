import { apiRequest, API_ENDPOINTS } from "../services/api.js";
import {
  configurarRutasNavegacion,
  obtenerRutaProyecto,
} from "../utils/rutas.js";
import {
  correoValido,
  limpiarDocumento,
  limpiarTelefono,
  nombreSinNumeros,
  normalizarTelefonoParaEnvio,
  validarDocumentoIdentidad,
  validarTelefonoContacto,
} from "../utils/validaciones.js";

const REGLAS_REGISTRO = {
  minContrasena: 8,
};

/* ---------- 1. Validadores puros (sin acceso al DOM) ---------- */

function validarNombre(valor) {
  if (!valor) return "Ingresa tu nombre completo.";
  if (/\d/.test(valor)) return "El nombre no admite números.";
  if (!nombreSinNumeros(valor)) return "Ingresa nombre y apellido.";
  return "";
}

function validarDocumento(valor) {
  return validarDocumentoIdentidad(valor);
}

function validarTelefono(valor) {
  return validarTelefonoContacto(valor);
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
    documento: limpiarDocumento(inputs.documento.value),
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
    const limpio = limpiarDocumento(inputs.documento.value);
    if (limpio !== inputs.documento.value) {
      inputs.documento.value = limpio;
    }
    mostrarErrorCampo(dom, "documento", "");
  });

  inputs.telefono?.addEventListener("input", () => {
    const limpio = limpiarTelefono(inputs.telefono.value);
    if (limpio !== inputs.telefono.value) {
      inputs.telefono.value = limpio;
    }
    mostrarErrorCampo(dom, "telefono", "");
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

function establecerEstadoBoton(dom, texto, deshabilitado) {
  if (dom.btnEnviar) dom.btnEnviar.disabled = deshabilitado;
  const spanTexto = dom.btnEnviar?.querySelector(".btn-text");
  if (spanTexto) spanTexto.textContent = texto;
}

function mostrarErrorServidorEnLinea(dom, mensaje) {
  const texto = String(mensaje || "No se pudo completar el registro.");
  const enMinuscula = texto.toLowerCase();

  if (enMinuscula.includes("correo") || enMinuscula.includes("email")) {
    mostrarErrorCampo(dom, "email", texto);
    return;
  }

  if (enMinuscula.includes("documento")) {
    mostrarErrorCampo(dom, "documento", texto);
    return;
  }

  mostrarErrorCampo(dom, "terminos", texto);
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

  establecerEstadoBoton(dom, "Creando cuenta...", true);

  try {
    await apiRequest(API_ENDPOINTS.registro, {
      method: "POST",
      body: JSON.stringify({
        nombre: valores.nombre,
        documento: valores.documento,
        telefono: normalizarTelefonoParaEnvio(valores.telefono),
        correo: valores.correo,
        contrasena: valores.contrasena,
      }),
    });

    dom.form.reset();
    limpiarTodosLosErrores(dom);
    establecerEstadoBoton(dom, "Cuenta creada · Redirigiendo...", true);

    const urlLogin = new URL("pages/login.html", obtenerRutaProyecto());
    urlLogin.searchParams.set("registrado", "1");

    window.setTimeout(() => {
      window.location.href = urlLogin.href;
    }, 650);
  } catch (error) {
    establecerEstadoBoton(dom, "Crear mi cuenta", false);
    mostrarErrorServidorEnLinea(dom, error.message);
  }
}

function inicializarRegistro() {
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
