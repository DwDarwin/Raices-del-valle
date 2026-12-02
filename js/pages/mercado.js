import {
  crearTarjetaProducto,
  vincularEventosTarjetas,
} from "../components/productCard.js";
import { API_ENDPOINTS, apiRequest } from "../services/api.js";

function normalizarTexto(texto) {
  return String(texto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function normalizarCategoria(categoria) {
  const valor = normalizarTexto(categoria);
  const equivalencias = {
    tuberculo: "tuberculos",
    tuberculos: "tuberculos",
    fruta: "frutas",
    frutas: "frutas",
    grano: "granos",
    granos: "granos",
    granja: "granja",
    canasta: "canastas",
    canastas: "canastas",
  };

  return equivalencias[valor] || valor;
}

function adaptarProducto(producto) {
  return {
    ...producto,
    precio: Number(producto.precio),
    stock: Number(producto.stock) || 0,
    recomendado: Number(producto.id) || 999,
    disponible:
      normalizarTexto(producto.estado) === "publicado" &&
      Number(producto.stock) > 0,
  };
}

let productos = [];
let categoriaActiva = "todos";
let ordenActivo = "recomendados";

const parametrosURL = new URLSearchParams(window.location.search);
let terminoBusqueda = normalizarTexto(parametrosURL.get("buscar") || "");

const categoryTabs = document.getElementById("categoryTabs");
const sortSelect = document.getElementById("sortSelect");
const productsGrid = document.getElementById("productsGrid");
const productCounter = document.getElementById("productCounter");
const emptyMessage = document.getElementById("emptyMessage");

function sincronizarPestanaActiva() {
  if (!categoryTabs) return;

  const botones = Array.from(categoryTabs.querySelectorAll(".tab-btn"));
  const categoriaUrl = normalizarCategoria(parametrosURL.get("categoria") || "");
  const botonCoincidente = botones.find(
    (tab) => normalizarCategoria(tab.dataset.category) === categoriaUrl,
  );

  if (botonCoincidente) {
    categoriaActiva = normalizarCategoria(botonCoincidente.dataset.category);
  }

  botones.forEach((tab) => {
    const activo =
      normalizarCategoria(tab.dataset.category) === categoriaActiva;
    tab.classList.toggle("active", activo);
    tab.setAttribute("aria-pressed", String(activo));
  });
}

async function cargarProductos() {
  try {
    const datos = await apiRequest(API_ENDPOINTS.productos);
    productos = Array.isArray(datos) ? datos.map(adaptarProducto) : [];
    renderizarProductos();
  } catch (error) {
    console.error("Error al cargar el catálogo:", error);

    productsGrid.replaceChildren();
    productCounter.textContent = "No se pudieron cargar los productos";
    emptyMessage.hidden = false;
  }
}

function obtenerProductosVisibles() {
  const resultado = productos.filter((producto) => {
    const coincideCategoria =
      categoriaActiva === "todos" ||
      normalizarCategoria(producto.categoria) === categoriaActiva;

    const nombreNormalizado = normalizarTexto(producto.nombre);
    const coincideBusqueda =
      !terminoBusqueda || nombreNormalizado.includes(terminoBusqueda);

    return producto.disponible && coincideCategoria && coincideBusqueda;
  });

  if (ordenActivo === "menor-precio") {
    resultado.sort((a, b) => Number(a.precio) - Number(b.precio));
  } else if (ordenActivo === "mayor-precio") {
    resultado.sort((a, b) => Number(b.precio) - Number(a.precio));
  } else {
    resultado.sort(
      (a, b) => Number(a.recomendado ?? 999) - Number(b.recomendado ?? 999),
    );
  }

  return resultado;
}

function renderizarProductos() {
  const visibles = obtenerProductosVisibles();

  productsGrid.innerHTML = visibles
    .map((producto) => crearTarjetaProducto(producto, true))
    .join("");

  vincularEventosTarjetas(productsGrid, document);

  const cantidad = visibles.length;
  productCounter.textContent = `${cantidad} producto${cantidad === 1 ? "" : "s"} disponible${cantidad === 1 ? "" : "s"}`;
  emptyMessage.hidden = cantidad !== 0;
}

categoryTabs?.addEventListener("click", (event) => {
  const boton = event.target.closest("[data-category]");
  if (!boton || !categoryTabs.contains(boton)) return;

  categoriaActiva = normalizarCategoria(boton.dataset.category);
  terminoBusqueda = "";

  const campoBusqueda = document.getElementById("busquedaProducto");
  if (campoBusqueda) {
    campoBusqueda.value = "";
  }

  const url = new URL(window.location.href);
  url.searchParams.delete("buscar");
  if (categoriaActiva === "todos") {
    url.searchParams.delete("categoria");
  } else {
    url.searchParams.set("categoria", categoriaActiva);
  }
  window.history.replaceState({}, "", url);

  categoryTabs.querySelectorAll(".tab-btn").forEach((tab) => {
    const activo = tab === boton;
    tab.classList.toggle("active", activo);
    tab.setAttribute("aria-pressed", String(activo));
  });

  renderizarProductos();
});

sortSelect?.addEventListener("change", () => {
  ordenActivo = sortSelect.value;
  renderizarProductos();
});

window.actualizarProductosCatalogo = function (nuevosProductos) {
  if (!Array.isArray(nuevosProductos)) {
    console.error("Se esperaba una lista de productos.");
    return;
  }

  productos = nuevosProductos.map(adaptarProducto);
  renderizarProductos();
};

sincronizarPestanaActiva();
cargarProductos();
