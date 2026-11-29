import { obtenerUsuario } from "../services/auth.js";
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
    const correo = usuario.correo || usuario.email || "";

    document.getElementById("perfilAvatarGrande").textContent = obtenerIniciales(usuario.nombre);
    document.getElementById("perfilResumenNombre").textContent = usuario.nombre || "Usuario";
    document.getElementById("perfilResumenCorreo").textContent = correo || "Sin correo registrado";
    document.getElementById("perfilRolBadge").textContent = usuario.rol || "Cliente";

    document.getElementById("perfilNombre").value = usuario.nombre || "";
    document.getElementById("perfilCorreo").value = correo;
    document.getElementById("perfilTelefono").value = usuario.telefono || "";
    document.getElementById("perfilCiudad").value = usuario.ciudad || "";
    document.getElementById("perfilDireccion").value = usuario.direccion || "";
}

document.addEventListener("DOMContentLoaded", async () => {
    const usuarioActivo = obtenerUsuario();

    if (!usuarioActivo) {
        window.location.href = "./login.html";
        return;
    }

    cargarDatosEnVista(usuarioActivo);

    // Si viene desde el menú con ?tab=seguridad, abre directo el cambio de contraseña
    const params = new URLSearchParams(window.location.search);
    const tabInicial = params.get("tab");
    if (tabInicial === "seguridad" || tabInicial === "datos") {
        activarTab(tabInicial);
    }

    // Cambio de pestañas
    document.querySelectorAll(".perfil-tab-btn").forEach(btn => {
        btn.addEventListener("click", () => activarTab(btn.dataset.tab));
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

    // Guardar datos de perfil
    const formDatos = document.getElementById("formDatosPerfil");
    formDatos.addEventListener("submit", async (e) => {
        e.preventDefault();

        const nombre = document.getElementById("perfilNombre").value.trim();
        const correo = document.getElementById("perfilCorreo").value.trim();
        const telefono = document.getElementById("perfilTelefono").value.trim();
        const ciudad = document.getElementById("perfilCiudad").value.trim();
        const direccion = document.getElementById("perfilDireccion").value.trim();

        if (!nombre || !correo) {
            await mostrarNotificacion({
                tipo: "error",
                titulo: "Campos incompletos",
                mensaje: "El nombre y el correo electrónico son obligatorios."
            });
            return;
        }

        const usuarioActualizado = {
            ...usuarioActivo,
            nombre,
            correo,
            email: correo,
            telefono,
            ciudad,
            direccion
        };

        // Actualiza en localStorage (ajusta la clave si tu auth.js usa una distinta)
        localStorage.setItem("usuarioActivo", JSON.stringify(usuarioActualizado));
        cargarDatosEnVista(usuarioActualizado);

        await mostrarNotificacion({
            tipo: "exito",
            titulo: "Perfil actualizado",
            mensaje: "Tus datos personales se guardaron correctamente."
        });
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

        if (usuarioActivo.password && usuarioActivo.password !== actual) {
            await mostrarNotificacion({
                tipo: "error",
                titulo: "Contraseña incorrecta",
                mensaje: "La contraseña actual ingresada no es correcta."
            });
            return;
        }

        const usuarioActualizado = {
            ...usuarioActivo,
            password: nueva
        };
        localStorage.setItem("usuarioActivo", JSON.stringify(usuarioActualizado));

        formPassword.reset();

        await mostrarNotificacion({
            tipo: "exito",
            titulo: "Contraseña actualizada",
            mensaje: "Tu contraseña ha sido cambiada con éxito."
        });
    });
});