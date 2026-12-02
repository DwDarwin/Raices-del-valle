import { esUsuarioAdmin, obtenerUsuario } from "../services/auth.js";
import {
  CODIGO_DESCUENTO,
  EVENTO_SUSCRIPCION_ACTUALIZADA,
  obtenerSuscripcionUsuario,
  registrarSuscripcionUsuario,
} from "../storage/suscripcionStorage.js";
import { obtenerRutaProyecto } from "../utils/rutas.js";

export function inicializarSuscripcion() {
  const formulario = document.getElementById("subscriptionForm");
  const correo = document.getElementById("newsletterEmail");
  const estadoFooter = document.getElementById("subscriptionStatus");
  const introFooter = document.getElementById("subscriptionIntro");
  const modal = document.getElementById("subscriptionModal");
  const iconoModal = document.querySelector("#subscriptionModalIcon i");
  const tituloModal = document.getElementById("subscriptionModalTitle");
  const textoModal = document.getElementById("subscriptionModalText");
  const codigo = document.getElementById("subscriptionDiscountCode");
  const accionesAuth = document.getElementById("subscriptionAuthActions");
  const linkLogin = document.getElementById("subscriptionLoginLink");
  const linkRegistro = document.getElementById("subscriptionRegisterLink");
  const cerrarModal = document.getElementById("closeSubscriptionModal");

  if (!formulario || !correo || !modal || !codigo || !cerrarModal) {
    return;
  }

  function abrirModal() {
    if (typeof modal.showModal === "function") {
      modal.showModal();
    } else {
      modal.setAttribute("open", "");
    }
  }

  function cerrar() {
    if (typeof modal.close === "function") {
      modal.close();
    } else {
      modal.removeAttribute("open");
    }
  }

  function configurarModalAutenticacion() {
    const raiz = obtenerRutaProyecto();
    if (linkLogin) linkLogin.href = new URL("pages/login.html", raiz).href;
    if (linkRegistro) {
      linkRegistro.href = new URL("pages/registro.html", raiz).href;
    }

    if (iconoModal) iconoModal.className = "bx bx-user-check";
    if (tituloModal) tituloModal.textContent = "Inicia sesión para recibir tu cupón";
    if (textoModal) {
      textoModal.textContent =
        "El beneficio de suscripción es de uso único por cuenta. Inicia sesión o regístrate para activar tu cupón de descuento.";
    }

    codigo.hidden = true;
    if (accionesAuth) accionesAuth.hidden = false;
    cerrarModal.textContent = "Ahora no";
    cerrarModal.classList.add("subscription-modal-close-text");
    abrirModal();
  }

  function configurarModalCupon(codigoDescuento) {
    if (iconoModal) iconoModal.className = "bx bx-check";
    if (tituloModal) tituloModal.textContent = "¡Gracias por suscribirte!";
    if (textoModal) {
      textoModal.textContent =
        "Recibirás novedades de la cosecha y ya tienes activo este cupón de 5% por única vez en tu próxima compra:";
    }

    codigo.textContent = codigoDescuento;
    codigo.hidden = false;
    if (accionesAuth) accionesAuth.hidden = true;
    cerrarModal.textContent = "Entendido";
    cerrarModal.classList.remove("subscription-modal-close-text");
    abrirModal();
  }

  const botonEnviar = formulario.querySelector('button[type="submit"]');

  function sincronizarEstadoFooter() {
    const usuario = obtenerUsuario();

    if (!usuario) {
      formulario.classList.remove("is-disabled");
      correo.disabled = false;
      correo.readOnly = false;
      if (botonEnviar) botonEnviar.disabled = false;
      if (estadoFooter) estadoFooter.hidden = true;
      if (introFooter) {
        introFooter.textContent =
          "Suscríbete con tu cuenta y recibe un cupón de descuento único para tu próxima compra.";
      }
      return;
    }

    const correoUsuario = usuario.correo || usuario.email || "";

    if (esUsuarioAdmin()) {
      if (correoUsuario) correo.value = correoUsuario;
      correo.disabled = true;
      correo.readOnly = true;
      if (botonEnviar) botonEnviar.disabled = true;
      formulario.classList.add("is-disabled");
      if (estadoFooter) {
        estadoFooter.hidden = false;
        estadoFooter.textContent = "Beneficio disponible solo para cuentas de cliente.";
      }
      return;
    }

    const suscripcion = obtenerSuscripcionUsuario(usuario);

    if (suscripcion) {
      if (correoUsuario) correo.value = correoUsuario;
      correo.disabled = true;
      correo.readOnly = true;
      if (botonEnviar) botonEnviar.disabled = true;
      formulario.classList.add("is-disabled");
      if (introFooter) {
        introFooter.textContent =
          "Suscríbete y recibe un cupón de descuento único para tu próxima compra.";
      }
      if (estadoFooter) {
        estadoFooter.hidden = false;
        estadoFooter.textContent = "Ya estás suscrito con esta cuenta.";
      }
      return;
    }

    formulario.classList.remove("is-disabled");
    correo.disabled = false;
    if (botonEnviar) botonEnviar.disabled = false;
    if (estadoFooter) estadoFooter.hidden = true;
    if (correoUsuario) {
      correo.value = correoUsuario;
      correo.readOnly = true;
    }
  }

  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();

    const usuario = obtenerUsuario();
    if (!usuario) {
      configurarModalAutenticacion();
      return;
    }

    if (esUsuarioAdmin()) {
      sincronizarEstadoFooter();
      return;
    }

    const suscripcionPrevia = obtenerSuscripcionUsuario(usuario);
    if (suscripcionPrevia) {
      sincronizarEstadoFooter();
      return;
    }

    const { creada, suscripcion } = registrarSuscripcionUsuario(usuario);
    if (!creada || !suscripcion) {
      sincronizarEstadoFooter();
      return;
    }

    sincronizarEstadoFooter();
    configurarModalCupon(suscripcion.codigoDescuento || CODIGO_DESCUENTO);
  });

  cerrarModal.addEventListener("click", cerrar);

  modal.addEventListener("click", (evento) => {
    if (evento.target === modal) {
      cerrar();
    }
  });

  document.addEventListener(
    EVENTO_SUSCRIPCION_ACTUALIZADA,
    sincronizarEstadoFooter,
  );

  sincronizarEstadoFooter();
}
