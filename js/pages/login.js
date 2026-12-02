import { apiRequest, API_ENDPOINTS } from "../services/api.js";
import { guardarSesion } from "../services/auth.js";
import { fusionarFavoritosInvitadoConUsuario } from "../storage/favoritosStorage.js";
import {
  configurarRutasNavegacion,
  obtenerRutaProyecto,
} from "../utils/rutas.js";

configurarRutasNavegacion(document);

const formLogin = document.getElementById("loginForm");
const btnEnviar = document.getElementById("btnEnviar");
const btnEnviarTexto = btnEnviar?.querySelector(".btn-text");
const loginNotice = document.getElementById("loginNotice");

const errorEmail = document.getElementById("errorEmail");
const errorPassword = document.getElementById("errorPassword");

const inputEmail = document.getElementById("email");
const inputPassword = document.getElementById("Contrasena");

const TEXTO_BOTON_DEFAULT = btnEnviarTexto?.textContent?.trim() || "Ingresar a mi cuenta";

function mostrarAvisoRegistroSiCorresponde() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("registrado") !== "1" || !loginNotice) return;

  loginNotice.textContent = "Cuenta creada con éxito. Inicia sesión para continuar.";
  loginNotice.hidden = false;

  const urlLimpia = new URL(window.location.href);
  urlLimpia.searchParams.delete("registrado");
  window.history.replaceState({}, "", urlLimpia);
}

function establecerEstadoBoton(texto, deshabilitado) {
  if (btnEnviar) btnEnviar.disabled = deshabilitado;
  if (btnEnviarTexto) btnEnviarTexto.textContent = texto;
}

mostrarAvisoRegistroSiCorresponde();

if (formLogin) {
  formLogin.addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const valEmail = inputEmail.value.trim();
    const valPassword = inputPassword.value.trim();

    let formularioValido = true;

    if (valEmail === "") {
      errorEmail.style.display = "block";
      formularioValido = false;
    } else {
      errorEmail.style.display = "none";
    }

    if (valPassword === "") {
      errorPassword.textContent = "Por favor, ingresa tu contraseña.";
      errorPassword.style.display = "block";
      formularioValido = false;
    } else {
      errorPassword.style.display = "none";
    }

    if (!formularioValido) return;

    establecerEstadoBoton("Ingresando...", true);

    try {
      const respuesta = await apiRequest(API_ENDPOINTS.login, {
        method: "POST",
        body: JSON.stringify({
          correo: valEmail,
          contrasena: valPassword,
        }),
      });

      guardarSesion(respuesta.token, respuesta.usuario);
      fusionarFavoritosInvitadoConUsuario(respuesta.usuario?.id);
      establecerEstadoBoton("Redirigiendo...", true);

      const usuario = respuesta.usuario;

      if (usuario.rol === "ADMIN") {
        window.location.href = new URL(
          "pages/admin.html",
          obtenerRutaProyecto(),
        ).href;
        return;
      }

      const destino = new URLSearchParams(window.location.search).get("redirect");

      if (destino === "canasta.html") {
        window.location.href = new URL(
          "pages/canasta.html",
          obtenerRutaProyecto(),
        ).href;
      } else {
        window.location.href = obtenerRutaProyecto().href;
      }
    } catch (error) {
      establecerEstadoBoton(TEXTO_BOTON_DEFAULT, false);

      errorPassword.textContent =
        error.status === 401
          ? "El correo o la contraseña son incorrectos."
          : error.message || "No fue posible iniciar sesión. Intenta nuevamente.";
      errorPassword.style.display = "block";
    }
  });
}

if (inputEmail) {
  inputEmail.addEventListener("input", () => {
    if (errorEmail) errorEmail.style.display = "none";
    if (errorPassword) errorPassword.style.display = "none";
  });
}

if (inputPassword) {
  inputPassword.addEventListener("input", () => {
    if (errorPassword) errorPassword.style.display = "none";
  });
}

const btnOjo = document.getElementById("ojo");

if (btnOjo && inputPassword) {
  btnOjo.addEventListener("click", () => {
    inputPassword.type =
      inputPassword.type === "password" ? "text" : "password";
  });
}
