import {
    cerrarSesion,
    obtenerUsuario
} from "../services/auth.js";
import {
    confirmarAccion,
    mostrarNotificacion
} from "../services/notificaciones.js";

let plantillaMenuCache = null;

function cargarEstilosPerfilMenu() {
    if (document.getElementById("css-perfil-menu")) return;

    const link = document.createElement("link");
    link.id = "css-perfil-menu";
    link.rel = "stylesheet";
    link.href = new URL("../../css/components/perfil-menu.css", import.meta.url).href;
    document.head.appendChild(link);
}

async function obtenerPlantillaMenu() {
    if (plantillaMenuCache) return plantillaMenuCache;

    const urlPlantilla = new URL("../../pages/perfil-menu.html", import.meta.url).href;
    const respuesta = await fetch(urlPlantilla);

    if (!respuesta.ok) {
        throw new Error(`No se pudo cargar perfil-menu.html (${respuesta.status})`);
    }

    plantillaMenuCache = await respuesta.text();
    return plantillaMenuCache;
}

function cerrarTodosLosMenus() {
    document.querySelectorAll(".perfil-dropdown").forEach(menu => {
        menu.classList.remove("abierto");
        menu.style.display = "none";
    });
}

function alternarMenu(menu) {
    const vaAAbrirse = !menu.classList.contains("abierto");
    cerrarTodosLosMenus();

    if (vaAAbrirse) {
        menu.classList.add("abierto");
        menu.style.display = "flex";
    }
}

async function construirMenuPerfil(usuarioActivo, iniciales) {
    const html = await obtenerPlantillaMenu();
    const contenedorTemporal = document.createElement("div");
    contenedorTemporal.innerHTML = html.trim();

    const menu = contenedorTemporal.firstElementChild;
    // Mostrar panel unicamente para administrador
    const opcionAdmin = menu.querySelector('[data-accion="ir-admin"]');

    if (usuarioActivo.rol === "ADMIN") {
        opcionAdmin.hidden = false;
    }
    const correo = usuarioActivo.correo || usuarioActivo.email || "";

    menu.querySelector("[data-perfil-iniciales]").textContent = iniciales;
    menu.querySelector("[data-perfil-nombre]").textContent = usuarioActivo.nombre;

    const elCorreo = menu.querySelector("[data-perfil-correo]");
    if (correo) {
        elCorreo.textContent = correo;
    } else {
        elCorreo.remove();
    }

    return menu;
}

async function inicializarSesion() {
    const usuarioActivo = obtenerUsuario();
    if (!usuarioActivo) return true;

    const botonesPerfil = document.querySelectorAll(".profile-btn");
    if (botonesPerfil.length === 0) return false;

    const partesNombre = usuarioActivo.nombre.trim().split(/\s+/);
    const primerNombre = partesNombre[0];
    let iniciales = primerNombre.charAt(0).toUpperCase();

    if (partesNombre.length > 1) {
        iniciales += partesNombre[1].charAt(0).toUpperCase();
    }

    cargarEstilosPerfilMenu();

    const urlBasePerfil = new URL("../../pages/perfil.html", import.meta.url).href;

    for (const btn of botonesPerfil) {
        if (btn.dataset.sesionInicializada === "true") continue;
        btn.dataset.sesionInicializada = "true";

        btn.innerHTML = `
            <div class="perfil-btn-avatar">${iniciales}</div>
            <span class="perfil-btn-saludo">Hola ${primerNombre}</span>
        `;

        btn.style.display = "flex";
        btn.style.alignItems = "center";
        btn.style.gap = "8px";

        if (btn.tagName.toLowerCase() === "a") {
            btn.href = "#";
        }

        const wrapper = document.createElement("div");
        wrapper.className = "perfil-menu-wrapper";
        btn.parentNode.insertBefore(wrapper, btn);
        wrapper.appendChild(btn);

        const menu = await construirMenuPerfil(usuarioActivo, iniciales);
        wrapper.appendChild(menu);

        btn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            alternarMenu(menu);
        });

        menu.addEventListener("click", async (e) => {
            const opcion = e.target.closest("[data-accion]");
            if (!opcion) return;

            const accion = opcion.dataset.accion;
            cerrarTodosLosMenus();

            if (accion === "ver-perfil") {
                window.location.href = `${urlBasePerfil}?tab=datos`;
                return;
            }

            if (accion === "cambiar-contrasena") {
                window.location.href = `${urlBasePerfil}?tab=seguridad`;
                return;
            }
            if (accion === "ir-admin") {
                window.location.href = new URL(
                    "../../pages/admin.html",
                    import.meta.url
                ).href;
                return;
            }

            if (accion === "cerrar-sesion") {
                const confirmado = await confirmarAccion({
                    titulo: "Cerrar sesión",
                    mensaje: "¿Deseas cerrar sesión?",
                    textoAceptar: "Sí, cerrar sesión",
                    textoCancelar: "Cancelar"
                });

                if (!confirmado) return;

                cerrarSesion();

                await mostrarNotificacion({
                    tipo: "exito",
                    titulo: "Sesión cerrada",
                    mensaje: "Has cerrado sesión correctamente."
                });

                window.location.reload();
            }
        });
    }

    document.addEventListener("click", (e) => {
        if (!e.target.closest(".perfil-menu-wrapper")) {
            cerrarTodosLosMenus();
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            cerrarTodosLosMenus();
        }
    });

    return true;
}

const verificador = setInterval(async () => {
    const listo = await inicializarSesion();
    if (listo) {
        clearInterval(verificador);
    }
}, 100);