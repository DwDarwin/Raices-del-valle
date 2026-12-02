import './components/sesion.js';
import { esUsuarioAdmin } from "./services/auth.js";
import { inicializarCarrito } from "./components/carrito.js";
import { inicializarHome } from "./pages/home.js";
import { inicializarMenuMovil } from "./components/menuMobile.js";
import { inicializarSuscripcion } from "./components/suscriptionModal.js";
import { configurarRutasNavegacion } from "./utils/rutas.js";
import { inicializarBuscador } from "./components/buscador.js";
import { inicializarFavoritosHeader } from "./components/favoritosHeader.js";


async function loadComponent(containerId, fileName) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const componentUrl = new URL(`../pages/${fileName}`, import.meta.url);

  try {
    const response = await fetch(componentUrl);
    if (!response.ok) {
      throw new Error(`Error HTTP ${response.status}: ${componentUrl}`);
    }
    container.innerHTML = await response.text();
  } catch (error) {
    console.error(`Error cargando ${fileName}:`, error);
  }
}

async function initializeApp() {
  try {
    const modoAdmin = esUsuarioAdmin();
    document.documentElement.classList.toggle("modo-admin", modoAdmin);

    await Promise.all([
      loadComponent("header-container", "header.html"),
      loadComponent("footer-container", "footer.html"),
      loadComponent("notificaciones-container", "notificaciones.html"),
    ]);

    configurarRutasNavegacion(document);
    inicializarMenuMovil(document);
    if (!modoAdmin) {
      inicializarFavoritosHeader(document);
      inicializarCarrito();
    }
    inicializarHome(document);
    inicializarBuscador();
    inicializarSuscripcion();

  } catch (error) {
    console.error("Fallo al inicializar", error);
  }
}

initializeApp();
