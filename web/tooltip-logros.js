"use strict";

// Tooltip de los logros del juego, al pasar el raton por su icono en la tabla
// de Logros. Los textos salen de web/logros-wow.js (generado desde
// achievements.json). Ese archivo son 343 KB, asi que no va en el <script> del
// index: se carga la primera vez que hace falta, al pasar el raton.
//
//   <img class="icono enmarcado" data-logro="629">
//
// El tooltip se coloca encima del icono si hay sitio y debajo si no, y se
// mueve con el scroll para no quedarse descolgado.

const ICONO_TOOLTIP = 44;

// Version del catalogo de logros. Se sube cuando se regenera logros-wow.js,
// para que el navegador no sirva la copia cacheada de la version anterior.
const CATALOGO_LOGROS_VERSION = 1;

const _tooltip = { lista: null, cargando: null, caja: null, actual: null };

// Nombre y descripcion pueden traer caracteres raros; se escapan antes de
// meterlos en el HTML del tooltip.
function _escTooltip(s) {
  return String(s == null ? "" : s)
    .replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function _cargarLogrosWow() {
  if (_tooltip.lista) return Promise.resolve(_tooltip.lista);
  if (_tooltip.cargando) return _tooltip.cargando;

  _tooltip.cargando = new Promise((listo) => {
    const tomar = () => {
      _tooltip.lista = window.LOGROS_WOW || null;
      listo(_tooltip.lista);
    };
    if (window.LOGROS_WOW) {
      tomar();
      return;
    }
    const s = document.createElement("script");
    // El parametro es la version del catalogo: al regenerar logros-wow.js el
    // navegador no debe seguir sirviendo la copia cacheada de la anterior.
    s.src = "logros-wow.js?v=" + CATALOGO_LOGROS_VERSION;
    s.onload = tomar;
    s.onerror = () => {
      // Sin descripciones el icono sigue funcionando; simplemente no hay tooltip.
      _tooltip.lista = null;
      listo(null);
    };
    document.head.appendChild(s);
  });
  return _tooltip.cargando;
}

function _datosLogro(id) {
  if (!_tooltip.lista) return null;
  void _cargarLogrosWow();
  return _tooltip.lista[String(id)] || null;
}

function _htmlTooltip(id, datos) {
  const [nombre, descripcion, faccion, requisitos, total] = datos;
  const texto = nombre || ("Logro " + id);
  const lado = faccion === 1 ? "alianza" : faccion === 2 ? "horda" : "";

  const reqs = requisitos && requisitos.length
    ? `<ul class="tip-logro-reqs">${requisitos.map(([n, c]) =>
        `<li>${_escTooltip(n)}${c > 1 ? ` <b>×${c}</b>` : ""}</li>`).join("")}</ul>`
    : "";
  const resto = total > (requisitos ? requisitos.length : 0)
    ? `<p class="tip-logro-resto">y ${total - requisitos.length} requisito(s) más</p>`
    : "";

  // El catalogo no trae los puntos del logro, asi que el pie solo dice lo que
  // se sabe: id, numero de requisitos y faccion.
  const requisitosTxt = total === 1 ? "1 requisito" : `${total} requisitos`;

  return `
    <div class="tip-logro-cabecera">
      <img class="tip-logro-icono" src="${_url(iconoLogro(id) || FALLBACK.logro)}" alt=""
           onerror="this.onerror=null;this.src='${_url(FALLBACK.logro)}'">
      <div class="tip-logro-titulos">
        <p class="tip-logro-nombre">${_escTooltip(texto)}</p>
        ${descripcion ? `<p class="tip-logro-desc">${_escTooltip(descripcion)}</p>` : ""}
      </div>
    </div>
    ${reqs}
    ${resto}
    <p class="tip-logro-pie">
      <span class="tip-logro-id">${id}</span>
      <span class="tip-logro-datos">${requisitosTxt}</span>
      ${lado ? `<span class="tip-logro-faccion ${lado}">${lado === "alianza" ? "Alianza" : "Horda"}</span>` : ""}
    </p>`;
}

function _crearCajaTooltip() {
  const caja = document.createElement("div");
  caja.className = "tip-logro";
  caja.setAttribute("role", "tooltip");
  caja.hidden = true;
  document.body.appendChild(caja);
  return caja;
}

function _colocarTooltip(caja, icono) {
  const r = icono.getBoundingClientRect();
  const c = caja.getBoundingClientRect();
  const margen = 10;
  const alto = window.innerHeight;

  // Arriba si cabe; si no, debajo del icono. El tooltip nunca sale de la
  // ventana por arriba ni por abajo.
  let top = r.top - c.height - margen;
  if (top < 8) top = r.bottom + margen;
  if (top + c.height > alto - 8) top = Math.max(8, alto - c.height - 8);

  let left = r.left + r.width / 2 - c.width / 2;
  const minimo = 8;
  const maximo = window.innerWidth - c.width - 8;
  left = Math.min(Math.max(left, minimo), Math.max(minimo, maximo));

  caja.style.top = Math.round(top + window.scrollY) + "px";
  caja.style.left = Math.round(left + window.scrollX) + "px";
}

function _mostrarTooltip(icono) {
  const id = icono.dataset.logro;
  if (!id) return;
  const datos = _datosLogro(id);
  if (!datos) return;

  // Un icono de una vista oculta no tiene tamaño: no hay nada que señalar.
  const r = icono.getBoundingClientRect();
  if (!r.width || !r.height) return;

  if (!_tooltip.caja) _tooltip.caja = _crearCajaTooltip();
  const caja = _tooltip.caja;
  caja.innerHTML = _htmlTooltip(id, datos);
  caja.hidden = false;
  _tooltip.actual = icono;
  _colocarTooltip(caja, icono);
}

function _ocultarTooltip() {
  _tooltip.actual = null;
  if (_tooltip.caja) _tooltip.caja.hidden = true;
}

// Un unico listener en el documento: vale para las filas que se pintan ahora
// y para las que se repinten despues, sin volver a enganchar nada.
function _conectarTooltipLogros() {
  if (_tooltip.conectado) return;
  _tooltip.conectado = true;

  document.addEventListener("mouseover", (e) => {
    const icono = e.target.closest && e.target.closest("img[data-logro]");
    if (!icono) return;
    // La primera vez tarda lo que tarda en cargar logros-wow.js.
    if (!_tooltip.lista) {
      _cargarLogrosWow().then(() => {
        if (_tooltip.actual === icono || icono.matches(":hover")) _mostrarTooltip(icono);
      });
      _tooltip.actual = icono;
      return;
    }
    _mostrarTooltip(icono);
  });

  document.addEventListener("mouseout", (e) => {
    const icono = e.target.closest && e.target.closest("img[data-logro]");
    if (!icono) return;
    // Salir hacia el propio tooltip no lo cierra: se puede leer con calma.
    _ocultarTooltip();
  });

  document.addEventListener("focusin", (e) => {
    // El icono no es enfocable; el enlace que lo envuelve si. Se busca el
    // icono dentro para que el tooltip tambien salga con el teclado.
    const directo = e.target.closest && e.target.closest("img[data-logro]");
    const icono = directo || (e.target.closest && e.target.closest("a.icono-enlace img[data-logro]"));
    if (icono) _mostrarTooltip(icono);
  });
  document.addEventListener("focusout", _ocultarTooltip);
  window.addEventListener("scroll", () => {
    if (_tooltip.actual && _tooltip.caja && !_tooltip.caja.hidden) {
      _colocarTooltip(_tooltip.caja, _tooltip.actual);
    }
  }, { passive: true });
  // La tabla de logros puede tener scroll propio: tambien hay que recolocar.
  document.addEventListener("scroll", () => {
    if (_tooltip.actual && _tooltip.caja && !_tooltip.caja.hidden) {
      _colocarTooltip(_tooltip.caja, _tooltip.actual);
    }
  }, { passive: true, capture: true });
  window.addEventListener("resize", _ocultarTooltip);
}

_conectarTooltipLogros();
