import {
    obtenerUsuario,
    obtenerToken,
    guardarSesion,
    cerrarSesion
} from "../services/auth.js";

import {
    apiRequest,
    API_ENDPOINTS
} from "../services/api.js";

import {
    obtenerUrlLogin,
    protegerRuta
} from "../services/Autorizacion.js";

import { mostrarNotificacion } from "../services/notificaciones.js";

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
    document.querySelectorAll(".perfil-tab-btn").forEach(btn => {
        btn.classList.toggle("activo", btn.dataset.tab === nombreTab);
    });

    document.querySelectorAll(".perfil-panel").forEach(panel => {
        panel.classList.toggle("activo", panel.id === `panel-${nombreTab}`);
    });
}

function cargarDatosEnVista(usuario) {
    const correo = usuario.correo || "";

    document.getElementById("perfilAvatarGrande").textContent =
        obtenerIniciales(usuario.nombre);

    document.getElementById("perfilResumenNombre").textContent =
        usuario.nombre || "Usuario";

    document.getElementById("perfilResumenCorreo").textContent =
        correo || "Sin correo registrado";

    document.getElementById("perfilRolBadge").textContent =
        usuario.rol || "Cliente";

    document.getElementById("perfilNombre").value =
        usuario.nombre || "";

    document.getElementById("perfilCorreo").value = correo;

    document.getElementById("perfilTelefono").value =
        usuario.telefono || "";
}

document.addEventListener("DOMContentLoaded", async () => {

    if (!protegerRuta()) {
        return;
    }

    let usuarioActivo = obtenerUsuario();
    const token = obtenerToken();

    // Identificación del usuario autenticado
    const usuarioId = usuarioActivo.id;

    if (!usuarioId) {
        await mostrarNotificacion({
            tipo: "error",
            titulo: "Error de sesión",
            mensaje: "No fue posible identificar tu usuario. Inicia sesión nuevamente."
        });

        cerrarSesion();
        window.location.replace(obtenerUrlLogin());
        return;
    }

    // Consultar perfil desde el backend
    try {
        const usuarioServidor = await apiRequest(
            `${API_ENDPOINTS.usuarios}/${usuarioId}`
        );

        usuarioActivo = {
            ...usuarioActivo,
            ...usuarioServidor
        };

        guardarSesion(token, usuarioActivo);

        cargarDatosEnVista(usuarioActivo);

    } catch (error) {
        console.error("Error al consultar el perfil:", error);

        await mostrarNotificacion({
            tipo: "error",
            titulo: "Error al cargar el perfil",
            mensaje: error.message || "No fue posible consultar tus datos."
        });

        if (error.status === 401) {
            cerrarSesion();
            window.location.replace(obtenerUrlLogin());
            return;
        }
    }

    // Pestaña inicial
    const params = new URLSearchParams(window.location.search);
    const tabInicial = params.get("tab");

    if (tabInicial === "seguridad" || tabInicial === "datos") {
        activarTab(tabInicial);
    }

    // Navegación entre pestañas
    document.querySelectorAll(".perfil-tab-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            activarTab(btn.dataset.tab);
        });
    });

    // Mostrar / ocultar contraseñas
    document.querySelectorAll(".toggle-pass-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const input = document.getElementById(btn.dataset.target);
            const icono = btn.querySelector("i");

            const esPassword = input.type === "password";

            input.type = esPassword ? "text" : "password";
            icono.className = esPassword ? "bx bx-hide" : "bx bx-show";
        });
    });

    // Actualizar perfil
    const formDatos = document.getElementById("formDatosPerfil");

    formDatos.addEventListener("submit", async (e) => {
        e.preventDefault();

        const nombre = document.getElementById("perfilNombre").value.trim();
        const telefono = document.getElementById("perfilTelefono").value.trim();
        const correo = usuarioActivo.correo;

        if (!nombre || !telefono) {
            await mostrarNotificacion({
                tipo: "error",
                titulo: "Campos incompletos",
                mensaje: "El nombre y el teléfono son obligatorios."
            });

            return;
        }

        const datos = {
            nombre,
            telefono,
            correo
        };

        try {
            const usuarioActualizado = await apiRequest(
                `${API_ENDPOINTS.usuarios}/${usuarioId}`,
                {
                    method: "PUT",
                    body: JSON.stringify(datos)
                }
            );

            // Actualizar la sesión con la respuesta del backend
            usuarioActivo = {
                ...usuarioActivo,
                ...usuarioActualizado
            };

            guardarSesion(token, usuarioActivo);

            cargarDatosEnVista(usuarioActivo);

            await mostrarNotificacion({
                tipo: "exito",
                titulo: "Perfil actualizado",
                mensaje: "Tus datos personales se actualizaron correctamente."
            });

        } catch (error) {
            console.error("Error al actualizar el perfil:", error);

            await mostrarNotificacion({
                tipo: "error",
                titulo: "No se pudo actualizar",
                mensaje: error.message || "Ocurrió un error al guardar tus datos."
            });

            if (error.status === 401) {
                cerrarSesion();
                window.location.replace(obtenerUrlLogin());
            }
        }
    });
    const campoCorreo = document.getElementById("perfilCorreo");
    const mensajeCorreo = document.getElementById("mensajeCorreo");

    campoCorreo.addEventListener("click", () => {
        mensajeCorreo.classList.remove("oculto");
    });

    campoCorreo.addEventListener("blur", () => {
        mensajeCorreo.classList.add("oculto");
    });

    // Cambiar contraseña
    const formPassword = document.getElementById("formCambiarContrasena");

    formPassword.addEventListener("submit", async (e) => {
        e.preventDefault();

        const actual = document.getElementById("contrasenaActual").value;
        const nueva = document.getElementById("contrasenaNueva").value;
        const confirmar = document.getElementById("contrasenaConfirmar").value;

        if (!actual || !nueva || !confirmar) {
            await mostrarNotificacion({
                tipo: "error",
                titulo: "Campos requeridos",
                mensaje: "Completa todos los campos de contraseña."
            });

            return;
        }

        if (nueva.length < 8) {
            await mostrarNotificacion({
                tipo: "error",
                titulo: "Contraseña muy corta",
                mensaje: "La nueva contraseña debe tener al menos 8 caracteres."
            });

            return;
        }

        if (nueva !== confirmar) {
            await mostrarNotificacion({
                tipo: "error",
                titulo: "No coinciden",
                mensaje: "La confirmación no coincide con la nueva contraseña."
            });

            return;
        }

        try {
            await apiRequest(
                `${API_ENDPOINTS.usuarios}/${usuarioId}/contrasena`,
                {
                    method: "PATCH",
                    body: JSON.stringify({
                        contrasenaActual: actual,
                        contrasenaNueva: nueva
                    })
                }
            );

            formPassword.reset();

            await mostrarNotificacion({
                tipo: "exito",
                titulo: "Contraseña actualizada",
                mensaje: "Tu contraseña se cambió correctamente."
            });

        } catch (error) {
            console.error("Error al cambiar la contraseña:", error);

            await mostrarNotificacion({
                tipo: "error",
                titulo: "No se pudo cambiar la contraseña",
                mensaje: error.message || "Verifica los datos e inténtalo nuevamente."
            });

            if (error.status === 401) {
                cerrarSesion();
                window.location.replace(obtenerUrlLogin());
            }
        }
    });
});
