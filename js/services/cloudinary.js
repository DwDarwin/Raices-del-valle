export const CLOUDINARY_CONFIG = {
  cloudName: "eqttftif",
  uploadPreset: "raices_productos",
  folder: "raices-del-valle/productos",
};

export const TIPOS_IMAGEN_PERMITIDOS = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export const TAMANO_MAX_IMAGEN_MB = 5;
const TAMANO_MAX_BYTES = TAMANO_MAX_IMAGEN_MB * 1024 * 1024;

export function estaCloudinaryConfigurado() {
  const { cloudName, uploadPreset } = CLOUDINARY_CONFIG;
  return (
    Boolean(cloudName && uploadPreset) &&
    cloudName !== "TU_CLOUD_NAME" &&
    uploadPreset !== "TU_UPLOAD_PRESET"
  );
}

export function validarArchivoImagen(archivo) {
  if (!archivo) {
    return "Selecciona un archivo de imagen.";
  }

  if (!TIPOS_IMAGEN_PERMITIDOS.includes(archivo.type)) {
    return "Formato no permitido. Usa una imagen JPG, PNG o WEBP.";
  }

  if (archivo.size > TAMANO_MAX_BYTES) {
    return `La imagen supera el máximo permitido de ${TAMANO_MAX_IMAGEN_MB} MB.`;
  }

  return "";
}

/**
 * Sube un archivo de imagen a Cloudinary y retorna su `secure_url`.
 */
export async function subirImagenCloudinary(archivo) {
  const errorValidacion = validarArchivoImagen(archivo);
  if (errorValidacion) {
    throw new Error(errorValidacion);
  }

  if (!estaCloudinaryConfigurado()) {
    throw new Error(
      "Cloudinary aún no está configurado. Agrega tu cloudName y uploadPreset en js/services/cloudinary.js.",
    );
  }

  const formData = new FormData();
  formData.append("file", archivo);
  formData.append("upload_preset", CLOUDINARY_CONFIG.uploadPreset);

  if (CLOUDINARY_CONFIG.folder) {
    formData.append("folder", CLOUDINARY_CONFIG.folder);
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    CLOUDINARY_CONFIG.cloudName,
  )}/image/upload`;

  let respuesta;
  try {
    respuesta = await fetch(endpoint, {
      method: "POST",
      body: formData,
    });
  } catch {
    throw new Error(
      "No fue posible conectar con Cloudinary. Verifica tu conexión a internet.",
    );
  }

  const datos = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok || !datos.secure_url) {
    throw new Error(
      datos?.error?.message ||
        "No fue posible subir la imagen a Cloudinary. Verifica el upload preset.",
    );
  }

  return datos.secure_url;
}
