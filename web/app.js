"use strict";

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const TITULO_BASE = document.title;

const ENTIDADES = {
  "&": "&#38;",
  "<": "&#60;",
  ">": "&#62;",
  '"': "&#34;",
};
const esc = (s) => String(s == null ? "" : s)
  .replace(/[&<>"]/g, (c) => ENTIDADES[c] || c);

// Texto para buscar: minusculas y sin acentos. Asi «igneas» encuentra
// «Ígneas» y «brazanegra» encuentra «Brazanegra».
const plano = (s) => String(s == null ? "" : s).toLowerCase()
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Logros que el motor usa como referencia: se resaltan en la tabla de logros.
const LOGROS_CLAVE = {
  6: "nivel", 7: "nivel", 8: "nivel", 9: "nivel", 10: "nivel", 11: "nivel",
  12: "nivel", 13: "nivel",
  238: "HK", 513: "HK", 515: "HK", 516: "HK", 512: "HK", 509: "HK",
  239: "HK", 869: "HK", 870: "HK",
  3838: "emblemas", 3839: "emblemas", 3840: "emblemas", 3841: "emblemas",
  3842: "emblemas", 3843: "emblemas",
  4785: "Emblematic", 3036: "Algalon", 2890: "Ulduar", 2716: "doble espec.",
  4608: "meta ICC", 4636: "meta ICC",
  4604: "ala ICC", 4605: "ala ICC", 4606: "ala ICC", 4607: "ala ICC", 4597: "ala ICC",
  4632: "ala ICC", 4633: "ala ICC", 4634: "ala ICC", 4635: "ala ICC",
  4628: "ala ICC", 4629: "ala ICC", 4630: "ala ICC", 4631: "ala ICC", 4583: "ala ICC",
  523: "reputaciones", 524: "reputaciones",
  503: "misiones", 504: "misiones", 505: "misiones",
  2085: "fragmentos", 2086: "fragmentos", 2087: "fragmentos",
};

// ------------------------------------------------------------------ helpers
function numeros(p, r) {
  const ids = new Set(), objs = new Set();
  for (const h of r.hallazgos) {
    (h.ids || []).forEach((i) => ids.add(i));
    (h.objs || []).forEach((i) => objs.add(i));
  }
  const boe = new Set();
  for (const o of p.objetos) {
    if ((o.cantidad || 0) > 0 && BOE[String(o.id)]) boe.add(o.id);
  }
  return { ids, objs, boe };
}

function bloqueHallazgos(titulo, lista, clase) {
  if (!lista.length) return "";
  const filas = lista.map((h) => `
    <div class="hallazgo ${clase}">
      <div class="peso">${Math.round(h.fuerza * 100)}%</div>
      <div>
        <h4>${esc(h.titulo)}</h4>
        <p>${esc(h.detalle)}</p>
        ${h.nota ? `<p class="porque">${esc(h.nota)}</p>` : ""}
        ${miniaturasHallazgo(h)}
      </div>
    </div>`).join("");
  return `<div class="bloque"><h3>${esc(titulo)}</h3>${filas}</div>`;
}

// Miniaturas de los objetos y logros que sostienen el hallazgo: el revisor
// los ve de un vistazo y decide si el indicio tiene sentido.
function miniaturasHallazgo(h) {
  const partes = [];
  if (h.objs && h.objs.length) {
    const vistos = new Set();
    for (const id of h.objs) {
      if (vistos.has(id)) continue;
      vistos.add(id);
      const ic = iconoItem(id);
      if (!ic) continue;
      partes.push(`<a class="icono-enlace" href="${esc(enlaceWowhead("objeto", id))}" ` +
                  `target="_blank" rel="noopener noreferrer" title="Objeto ${esc(id)} · abrir en Wowhead">` +
                  `<img class="icono miniatura" src="iconos/${esc(ic)}.jpg" alt="" loading="lazy" ` +
                  `width="20" height="20" ` +
                  `onerror="this.style.visibility='hidden'"></a>`);
      if (partes.length >= 24) break;
    }
  }
  if (h.ids && h.ids.length) {
    for (const id of h.ids) {
      const ic = iconoLogro(id);
      if (!ic) continue;
      // Sin title nativo: el tooltip de la web explica el logro y el nombre
      // accesible va en aria-label para que no se solapen.
      partes.push(`<a class="icono-enlace" href="${esc(enlaceWowhead("logro", id))}" ` +
                  `target="_blank" rel="noopener noreferrer" aria-label="Ver el logro ${esc(id)} en Wowhead">` +
                  `<img class="icono miniatura" src="iconos/${esc(ic)}.jpg" alt="" loading="lazy" ` +
                  `width="20" height="20" data-logro="${esc(id)}" ` +
                  `onerror="this.style.visibility='hidden'"></a>`);
      if (partes.length >= 30) break;
    }
  }
  if (!partes.length) return "";
  return `<div class="miniaturas">${partes.join("")}</div>`;
}

function resumenLinea(p, r) {
  return `${p.nombre || "?"} — ${p.reino || "?"} (${p.clase || "?"} ${p.raza || "?"}, nivel ${p.nivel || "?"})`;
}

// Fila para la hoja de trabajo: un dato por columna, en el orden que pide el
// Excel. Se copia en una sola linea con tabuladores, asi al pegar cada valor
// cae en su columna. El logro 6 es «Nivel 10»; el nombre interno es el de la
// ficha (el que el personaje tiene en Thalassa).
function filaExcel(p) {
  const columnas = [
    p.remoto,                            // nombre externo (servidor de origen)
    p.clase,
    p.raza,
    p.servidorOrigen || p.reinoOrigen,   // servidor del que proviene
    p.logros.get(6) || "",               // fecha del logro «Nivel 10»
    p.nombre,                            // nombre interno en Thalassa
  ];
  return columnas
    .map((v) => String(v == null ? "" : v).replace(/[\t\r\n]+/g, " ").trim())
    .join("\t");
}

// Mensaje para reclamar una migración en el foro. El nombre del personaje
// sustituye al hueco de la plantilla; si no se pudo leer, se usa el remoto.
function mensajeReclamacion(p) {
  const nombre = (p.nombre || p.remoto || "jugador").trim();
  return `Hola ${nombre}!

Si ya has publicado tu reclamación en el foro de Migraciones, puedes ignorar este mensaje.

En primer lugar, queremos aclararte que tu migración NO HA SIDO RECHAZADA DEFINITIVAMENTE. El rechazo inicial forma parte del proceso habitual de revisión del Departamento de Migraciones y no implica necesariamente que no puedas continuar con el trámite.

Para seguir con el proceso, debes publicar una reclamación en el subforo de Migraciones. Te dejamos los enlaces necesarios:

Subforo de Migraciones: https://naerzone.com/subforo/151/migraciones.html

Plantilla de reclamación: https://naerzone.com/post/151/151402/reclamaciones-gratuitas.html

Guía y normativa de Migraciones: https://naerzone.com/post/151/133977/guia-y-normativa-migraciones.html

Recuerda que es obligatorio utilizar la plantilla indicada y completar todos los apartados correspondientes.

Por último, te recomendamos revisar la guía y normativa, donde encontrarás respuesta a la mayoría de las dudas habituales. Si aun así necesitas ayuda, puedes crear un hilo en el subforo de Migraciones utilizando la etiqueta «Duda» y plantear allí tus consultas. Estaremos encantados de ayudarte. 🙂

--------------
Departamento De Migraciones
NaerZone.`;
}

// Mensajes de veredicto para el foro. Se copian como HTML porque el foro lo
// interpreta; el nombre del personaje sustituye al hueco de la plantilla.
function mensajeAceptado(p) {
  const nombre = esc((p.nombre || p.remoto || "jugador").trim());
  const color = colorClase(p.clase) || "#996600";
  return `<div style="background-color:rgba(255,255,255,0.03); border-radius:6px; border:1px solid #5a4a32; margin-bottom:10px; margin-left:0; margin-right:0; margin-top:20px; padding:20px 20px">
<p><span style="font-family:Arial,Helvetica,sans-serif">&iexcl;Hola <span style="color:${color}">${nombre}</span>!</span></p>

<p><span style="font-family:Arial,Helvetica,sans-serif">Hemos revisado los archivos proporcionados y nos complace informarte que tu personaje <strong>ya est&aacute; disponible</strong> en nuestro servidor.</span></p>

<p><span style="font-family:Arial,Helvetica,sans-serif">Puedes completar el proceso de migraci&oacute;n desde el <strong><a href="https://naerzone.com/gestion/index.php"><span style="color:#f1c40f">Panel de control</span></a></strong> de tu cuenta. &iexcl;Que disfrutes de tu personaje!</span></p>

<div style="background-color:#12261a; border-radius:4px; border:1px solid #27ae60; color:#2ecc71; display:table; font-size:15px; margin-bottom:14px; margin-left:0; margin-right:0; margin-top:14px; padding:6px 12px"><span style="font-family:Arial,Helvetica,sans-serif"><strong>✔ Reclamaci&oacute;n Aceptada.</strong></span></div>

<p><span style="font-family:Arial,Helvetica,sans-serif"><em>Atentamente,</em><br />
<span style="color:#2ecc71"><strong>Mj</strong></span></span></p>

<hr />
<p><span style="font-family:Arial,Helvetica,sans-serif"><span style="color:#ffffff"><strong><em>Departamento de Migraciones<br />
NaerZone</em></strong></span></span></p>
</div>`;
}

function mensajeRechazado(p) {
  const nombre = esc((p.nombre || p.remoto || "jugador").trim());
  const color = colorClase(p.clase) || "#ff6699";
  return `<div style="background-color:rgba(255,255,255,0.03); border-radius:6px; border:1px solid #5a4a32; margin-bottom:10px; margin-left:0; margin-right:0; margin-top:20px; padding:20px 20px">
<p><span style="font-family:Arial,Helvetica,sans-serif">&iexcl;Hola </span><span style="color:${color}"><strong>${nombre}</strong></span><span style="font-family:Arial,Helvetica,sans-serif">!</span></p>

<p><span style="font-family:Arial,Helvetica,sans-serif">Hemos revisado los archivos proporcionados en relaci&oacute;n con tu migraci&oacute;n, pero lamentablemente <strong>no podemos proceder con la misma</strong> debido al incumplimiento de condiciones necesarias para el proceso. Este rechazo no se debe a un error de tu parte: simplemente tu migraci&oacute;n no cumple con nuestros requisitos internos, que no son de dominio p&uacute;blico.</span></p>

<div style="background-color:#2a1212; border-left:4px solid #e74c3c; border-radius:4px; border:1px solid #c0392b; color:#e74c3c; display:table; font-size:15px; margin-bottom:14px; margin-left:0; margin-right:0; margin-top:14px; padding:6px 12px"><span style="font-family:Arial,Helvetica,sans-serif"><strong>✖ Reclamaci&oacute;n Rechazada.</strong></span></div>

<p><span style="font-family:Arial,Helvetica,sans-serif"><em>Atentamente,</em><br />
<span style="color:#27ae60"><strong>MJ</strong></span></span></p>

<hr />
<p><span style="font-family:Arial,Helvetica,sans-serif"><span style="color:#ffffff"><strong><em>Departamento de Migraciones<br />
NaerZone</em></strong></span></span></p>
</div>`;
}

async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = texto;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
}

function informeTexto(p, r) {
  const lineas = [
    resumenLinea(p, r),
    "",
    `VEREDICTO: ${r.nivel} (${r.nota.toFixed(1)}/100)${r.familia ? " — " + r.familia : ""}`,
    "",
  ];
  const grupos = [
    ["PRUEBAS", r.hallazgos.filter((h) => h.fuerza >= 0.8)],
    ["INDICIOS", r.hallazgos.filter((h) => h.fuerza >= 0.5 && h.fuerza < 0.8)],
    ["ANOMALÍAS", r.hallazgos.filter((h) => h.fuerza < 0.5)],
  ];
  for (const [titulo, lista] of grupos) {
    if (!lista.length) continue;
    lineas.push(titulo);
    for (const h of lista) {
      lineas.push(`  [${Math.round(h.fuerza * 100)}%] ${h.titulo}`);
      lineas.push(`      ${h.detalle}`);
      if (h.nota) lineas.push(`      ${h.nota}`);
    }
    lineas.push("");
  }
  if (!r.hallazgos.length) {
    lineas.push("Sin indicios. Un perfil bien falsificado no deja contradicciones internas.", "");
  }
  lineas.push(`Datos: ${p.logros.size} logros, ${p.objetos.length} objetos, ${p.hk} HK, ` +
              `${p.honor} honor, ${p.arena} arena, ${p.oro} oro.`);
  return lineas.join("\n");
}

// ------------------------------------------------------------------- resumen
function renderResumen(p, r) {
  const pruebas = r.hallazgos.filter((h) => h.fuerza >= 0.8);
  const indicios = r.hallazgos.filter((h) => h.fuerza >= 0.5 && h.fuerza < 0.8);
  const anomalias = r.hallazgos.filter((h) => h.fuerza < 0.5);
  const exaltadas = p.reps.filter((x) => x.valor >= 42000).length;

  const veredicto = `
    <div class="veredicto ${r.nivel}">
      <div class="nota">${r.nota.toFixed(1)}</div>
      <div>
        <div class="nivel">${r.nivel}</div>
        <div class="quien">${nombreClase(p)} · ${esc(p.reino || "?")} ·
          ${esc(p.clase || "?")} ${esc(p.raza || "?")} · nivel ${p.nivel || "?"}</div>
        <div class="motivo">${r.familia ? "Motivo principal: " + esc(r.familia) : "Sin hallazgos"}</div>
      </div>
    </div>`;

  const datos = `
    <div class="bloque">
      <h3>Datos del personaje</h3>
      <div class="datos">
        <div class="dato"><b>${p.logros.size}</b><span>logros</span></div>
        <div class="dato"><b>${p.objetos.length}</b><span>objetos</span></div>
        <div class="dato"><b>${p.hk}</b><span>HK</span></div>
        <div class="dato"><b>${p.honor}</b><span>honor</span></div>
        <div class="dato"><b>${p.arena}</b><span>arena</span></div>
        <div class="dato"><b>${p.oro}</b><span>oro</span></div>
        <div class="dato"><b>${exaltadas}</b><span>exaltadas</span></div>
        <div class="dato"><b>${p.reps.length}</b><span>reputaciones</span></div>
      </div>
    </div>`;

  return veredicto
    + bloqueHallazgos("Pruebas", pruebas, "prueba")
    + bloqueHallazgos("Indicios", indicios, "indicio")
    + bloqueHallazgos("Anomalías · se anotan aunque sean frecuentes", anomalias, "anomalia")
    + datos
    + `<div class="barra-inferior">
         <button id="copiar" class="secundario">Copiar informe</button>
         <button id="otra" class="secundario">Analizar otro</button>
       </div>`;
}

// ------------------------------------------------------------------- perfil
function barraFila(nombre, valor, maximo, clase, sufijo, icono) {
  const pct = maximo > 0 ? Math.min(100, (valor / maximo) * 100) : 0;
  return `<div class="barra-fila">
    <span class="barra-nombre">${icono || ""}${esc(nombre)}</span>
    <span class="barra ${clase || ""}"><i style="width:${pct.toFixed(1)}%"></i></span>
    <span class="valor">${valor}${sufijo || ""}</span>
  </div>`;
}

// El eje de la curva usa el formato corto (26/04); el detalle diario necesita
// el mes en palabras para titularse sin abreviaturas.
const NOMBRES_MES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
function nombreMes(clave) {
  const [anio, mes] = clave.split("-");
  return `${NOMBRES_MES[Number(mes) - 1] || mes} ${anio}`;
}
function diasDelMes(clave) {
  const [anio, mes] = clave.split("-").map(Number);
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

// La curva de siempre: una barra por mes con logros. Cada barra es un botón
// para poder ampliarla al detalle diario sin añadir controles a la tarjeta.
function histogramaLogros(p) {
  return `<div class="hist-bloque">${histMeses(p)}</div>`;
}

function histMeses(p) {
  const porMes = new Map();
  for (const [, f] of p.logros) {
    const mes = f.slice(0, 7);
    porMes.set(mes, (porMes.get(mes) || 0) + 1);
  }
  const meses = [...porMes.keys()].sort();
  if (!meses.length) return "";
  const max = Math.max(...meses.map((m) => porMes.get(m)));
  const salto = Math.max(1, Math.ceil(meses.length / 12));
  const cols = meses.map((m, i) => {
    const n = porMes.get(m);
    const alto = Math.round((n / max) * 100);
    const etiq = (i % salto === 0 || i === meses.length - 1)
      ? `<span>${m.slice(2).replace("-", "/")}</span>` : "<span></span>";
    return `<button type="button" class="col" data-mes="${m}"
      title="${m}: ${n} logro(s). Pulsa para ver el detalle diario."
      aria-label="${esc(nombreMes(m))}: ${n} logro(s). Ver el detalle diario"
      >${etiq}<i style="height:${Math.max(3, alto)}%"></i></button>`;
  }).join("");
  return `<div class="histograma" aria-label="Logros por mes">${cols}</div>
    <p class="pie-mini">${meses.length} mes(es) · máximo ${max} logros en un mes · de ${meses[0]} a ${meses[meses.length - 1]} · <span class="hist-pista">pulsa un mes para ver sus días</span></p>`;
}

// Detalle de un mes: una barra por día, incluyendo los días sin logros para
// que el hueco se vea como hueco y no como dos días seguidos.
function histDias(p, mes, conTabla) {
  const dias = diasDelMes(mes);
  const cuenta = new Array(dias + 1).fill(0);
  for (const [, f] of p.logros) {
    if (f.slice(0, 7) !== mes) continue;
    const d = Number(f.slice(8, 10));
    if (d >= 1 && d <= dias) cuenta[d]++;
  }
  const total = cuenta.reduce((s, n) => s + n, 0);
  const max = Math.max(1, ...cuenta);
  const pico = cuenta.indexOf(max);              // primer día con el máximo
  const activos = cuenta.filter((n) => n > 0).length;

  // Etiquetas cada cinco días y en el último, salvo que choque con el anterior.
  const marcas = new Set([1]);
  for (let d = 5; d <= dias; d += 5) marcas.add(d);
  if (!marcas.has(dias) && dias - Math.max(...marcas) >= 2) marcas.add(dias);

  let cols = "";
  for (let d = 1; d <= dias; d++) {
    const n = cuenta[d];
    const alto = Math.round((n / max) * 100);
    const sel = d === pico;
    // El día abierto lleva siempre su cifra en el eje, aunque no caiga en una
    // marca cada cinco días; los demás conservan las marcas normales.
    const marca = (marcas.has(d) || sel)
      ? `<span${sel ? ' class="dia-eje"' : ""}>${d}</span>`
      : "<span></span>";
    const fecha = `${mes}-${String(d).padStart(2, "0")}`;
    if (!n) {
      cols += `<div class="col cero" title="${fecha}: sin logros"
        >${marca}<i style="height:3%"></i></div>`;
      continue;
    }
    cols += `<button type="button" class="col${sel ? " pico dia-sel" : ""}"
      data-mes="${mes}" data-dia="${d}" data-marca="${marcas.has(d) ? d : ""}"
      aria-pressed="${sel}"
      title="${fecha}: ${n} logro(s). Pulsa para ver cuáles."
      aria-label="${d} de ${esc(nombreMes(mes))}: ${n} logro(s). Ver los logros del día"
      >${marca}<i style="height:${Math.max(3, alto)}%"></i></button>`;
  }

  return `<div class="hist-cab">
      <button type="button" class="hist-volver" data-mes="${mes}">← Volver a los meses</button>
      <span class="hist-titulo">${esc(nombreMes(mes))}</span>
      <span class="hist-cuenta">${total} logro${total === 1 ? "" : "s"}</span>
    </div>
    <div class="histograma hist-dias" role="group"
      aria-label="Logros por día de ${esc(nombreMes(mes))}">${cols}</div>
    <p class="pie-mini">${total} logro${total === 1 ? "" : "s"} · ${activos} de ${dias} día${dias === 1 ? "" : "s"} con actividad · máximo ${max} el día ${pico} · <span class="hist-pista">pulsa un día para ver sus logros · ← → recorren los días</span></p>
    ${_panelDia(p, mes, pico, conTabla)}`;
}

// Logros de una fecha concreta, ordenados por id como en la tabla.
function _logrosDelDia(p, mes, dia) {
  const fecha = `${mes}-${String(dia).padStart(2, "0")}`;
  const filas = [];
  for (const [id, f] of p.logros) {
    if (f === fecha) filas.push({ id, nombre: p.nombres.get(id) || String(id) });
  }
  filas.sort((a, b) => a.id - b.id);
  return filas;
}

// Lista de logros del día seleccionado. El día con más logros se muestra
// abierto al entrar al mes; los demás se abren al pulsar su barra.
function _panelDia(p, mes, dia, conTabla) {
  const filas = _logrosDelDia(p, mes, dia);
  const nombreDia = NOMBRES_MES[Number(mes.slice(5, 7)) - 1];
  const fecha = `${mes}-${String(dia).padStart(2, "0")}`;
  const items = filas.map((x) => `
    <li>
      ${etiquetaIcono(iconoLogro(x.id), "logro", "mini", enlaceWowhead("logro", x.id), x.id)}
      <span class="hist-dia-nombre" title="${esc(x.nombre)}">${esc(x.nombre)}</span>
      <span class="hist-dia-id">${x.id}</span>
    </li>`).join("");
  return `<div class="hist-dia-detalle" data-dia="${dia}">
      <div class="hist-dia-cab">
        <span class="hist-dia-titulo">${dia} de ${nombreDia}</span>
        <span class="hist-dia-cuenta">${filas.length} logro${filas.length === 1 ? "" : "s"}</span>
        ${conTabla ? `<button type="button" class="hist-ver-tabla" data-fecha="${fecha}"
          title="Ver este día en la tabla de logros">Ver en la tabla ↓</button>` : ""}
        <button type="button" class="hist-dia-cerrar" aria-label="Ocultar los logros del día">×</button>
      </div>
      <ul class="hist-dia-lista">${items}</ul>
    </div>`;
}

// ------------------------------------------------------- iconos del perfil
// La ficha llega en español y con variantes ("PALADIN", "SHAMAN", "Elfo
// Nocturno", "Human"), así que se compara todo sin acentos ni mayúsculas.
const _normal = (s) => String(s == null ? "" : s).toLowerCase()
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

// Iconos SVG de clase que acompañan al nombre (web/iconos/clases/).
const CLASE_SVG = {
  "guerrero": "warrior", "warrior": "warrior",
  "paladin": "paladin",
  "cazador": "hunter", "hunter": "hunter",
  "picaro": "rogue", "rogue": "rogue",
  "sacerdote": "priest", "priest": "priest",
  "caballero de la muerte": "dk", "death knight": "dk",
  "chaman": "shaman", "shaman": "shaman",
  "mago": "mage", "mage": "mage",
  "brujo": "warlock", "warlock": "warlock",
  "druida": "druid", "druid": "druid",
};

// Los logros de personaje del juego se llaman achievement_character_<raza>_<sexo>.
const RAZA_LOGRO = {
  "humano": "human", "human": "human",
  "enano": "dwarf",
  "elfo nocturno": "nightelf", "elfo de la noche": "nightelf",
  "gnomo": "gnome",
  "draenei": "draenei",
  "no-muerto": "undead", "no muerto": "undead",
  "tauren": "tauren",
  "trol": "troll", "troll": "troll",
  "orco": "orc",
  "elfo de sangre": "bloodelf",
};

const ICONO_CIFRA = {
  logros: "achievement_general",
  objetos: "inv_misc_bag_10",
  boe: "inv_box_02",
  exaltadas: "achievement_reputation_01",
  monturas: "ability_mount_ridinghorse",
  hk: "ability_dualwield",
  honor: "inv_jewelry_trinketpvp_01",
  arena: "achievement_arena_3v3_4",
  oro: "inv_misc_coin_01",
};

function iconoSvgClase(clase) {
  const archivo = CLASE_SVG[_normal(clase)];
  if (!archivo) return "";
  return `<img class="icono-clase" src="iconos/clases/${archivo}.svg" alt="" aria-hidden="true">`;
}

// Colores de clase del juego, para el nombre del personaje.
const COLOR_CLASE = {
  "guerrero": "#c79c6e", "warrior": "#c79c6e",
  "paladin": "#f58cba",
  "cazador": "#abd473", "hunter": "#abd473",
  "picaro": "#fff569", "rogue": "#fff569",
  "sacerdote": "#ffffff", "priest": "#ffffff",
  "caballero de la muerte": "#e04b60", "death knight": "#e04b60",
  "chaman": "#4a9ee8", "shaman": "#4a9ee8",
  "mago": "#69ccf0", "mage": "#69ccf0",
  "brujo": "#a894e6", "warlock": "#a894e6",
  "druida": "#ff7d0a", "druid": "#ff7d0a",
};

function colorClase(clase) {
  return COLOR_CLASE[_normal(clase)] || "";
}

// El nombre del personaje, con el color de su clase.
function nombreClase(p) {
  const color = colorClase(p.clase);
  const nombre = esc(p.nombre || "Sin nombre");
  return color ? `<span style="color:${color}">${nombre}</span>` : nombre;
}

// Dato de la ficha que se copia al pulsarlo. Si no hay valor se pinta el
// guion sin boton, para no ofrecer una copia vacia.
function datoCopiar(valor, etiqueta) {
  if (!valor) return esc("—");
  return `<button type="button" class="dato-copiar" data-copiar="${esc(valor)}"
      title="Copiar ${esc(etiqueta)}: ${esc(valor)}"
      aria-label="Copiar ${esc(etiqueta)}: ${esc(valor)}"
    ><span class="dato-copiar-texto">${esc(valor)}</span><svg class="dato-copiar-icono dato-copiar-copia"
      viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
    ><rect x="9" y="9" width="13" height="13" rx="2"/><path
      d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><svg
      class="dato-copiar-icono dato-copiar-hecho" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" stroke-width="2.4" stroke-linecap="round"
      stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg></button>`;
}

// El icono de personaje del juego ya es raza + género, que es justo lo que
// resume esa fila; si la raza no se reconoce se cae al humano.
function iconoGenero(raza, genero) {
  const g = _normal(genero);
  const sexo = g.startsWith("f") ? "female" : g.startsWith("m") ? "male" : "";
  if (!sexo) return "";
  return `achievement_character_${RAZA_LOGRO[_normal(raza)] || "human"}_${sexo}`;
}

// Rango de equitación según el tope de la habilidad: 75 aprendiz, 150 oficial,
// 225 experto y 300 artesano. El texto de la ficha puede traer el sufijo
// "con entry: NNN", así que se limpia antes de comparar.
function rangoEquitacion(h) {
  const nombre = _normal(String(h.nombre || "").replace(/\s*(?:con\s+)?entry:\s*\d+/i, ""));
  if (nombre !== "equitacion" && nombre !== "riding") return "";
  const tope = Number(h.max) || 0;
  if (tope <= 0) return "";
  if (tope <= 75) return "Aprendiz";
  if (tope <= 150) return "Oficial";
  if (tope <= 225) return "Experto";
  if (tope <= 300) return "Artesano";
  return "";
}

// Nombre de un objeto de la entrega: primero el que trae la propia ficha y,
// si no está, el catálogo local de objetos (web/objetos.js, cargado aparte).
function nombreObjeto(id, nombresFicha) {
  if (nombresFicha && nombresFicha.has(id)) return nombresFicha.get(id);
  const mapa = (typeof OBJETOS !== "undefined" && OBJETOS) || window.OBJETOS || null;
  return (mapa && mapa[String(id)]) || "";
}

// El servidor anota la entrega en varias líneas de 12 objetos con la misma
// fecha. Para la ficha es una sola entrega, así que se juntan las consecutivas
// sin tocar los datos del análisis.
function agruparEntregas(logs) {
  const salida = [];
  for (const l of logs) {
    const previo = salida[salida.length - 1];
    if (l.items && l.items.length && previo && previo.items && previo.fecha === l.fecha) {
      previo.items = previo.items.concat(l.items);
      continue;
    }
    salida.push({ ...l, items: l.items ? l.items.slice() : l.items });
  }
  return salida;
}

function renderPerfil(p, r) {
  const n = numeros(p, r);
  const exaltadas = p.reps.filter((x) => x.valor >= 42000).length;
  const skills = p.habilidades.filter((h) => h.max > 0);

  // Nombres que ya vienen en la ficha (equipo y emblemas). El resto de la
  // entrega se resuelve con el catálogo de objetos.
  const nombresFicha = new Map();
  for (const o of p.objetos.concat(p.emblemas)) {
    if (o.nombre) nombresFicha.set(o.id, o.nombre);
  }

  // Profesiones de la ficha, separadas por los bloques de la tabla de
  // habilidades. Si la cabecera no viniera, se reparten por nombre: cocina,
  // pesca, primeros auxilios y equitacion son secundarias.
  const profesiones = skills.filter((h) => grupoHabilidad(h.nombre, h.enlace) === "profesiones");
  const esSecundaria = (h) => h.grupo ? h.grupo === "secundarias" : esHabilidadSecundaria(h.nombre);
  const profPrimarias = profesiones.filter((h) => !esSecundaria(h));
  const profSecundarias = profesiones.filter(esSecundaria);

  const tarjetaProfesiones = (titulo, lista) => `
    <div class="cifra cifra-profesion">
      <span class="cifra-titulo">${esc(titulo)}</span>
      ${lista.length
        ? `<div class="profesion-lista">${lista.map((h) => {
            const rango = rangoEquitacion(h);
            return `<div class="profesion">
              ${etiquetaIcono(iconoHabilidad(h.nombre, h.enlace), "hechizo", "mini")}
              <span class="profesion-nombre">${esc(String(h.nombre || "").replace(/\s*(?:con\s+)?entry:\s*\d+/i, "").trim())}</span>
              ${rango ? `<span class="profesion-rango">${rango}</span>` : ""}
              <b class="profesion-nivel">${h.actual} / ${h.max}</b>
            </div>`;
          }).join("")}</div>`
        : `<p class="vacio">Sin profesiones.</p>`}
    </div>`;

  const cifrasProfesiones = `<div class="cifras-profesiones">
    ${tarjetaProfesiones("Profesiones primarias", profPrimarias)}
    ${profSecundarias.length ? tarjetaProfesiones("Profesiones secundarias", profSecundarias) : ""}
  </div>`;

  // Contadores con el icono que el juego usa para cada cosa.
  const cifras = [
    { v: p.logros.size, t: "logros", i: ICONO_CIFRA.logros, k: "logro" },
    { v: p.objetos.length, t: "objetos", i: ICONO_CIFRA.objetos, k: "objeto" },
    { v: n.boe.size, t: "BoE", i: ICONO_CIFRA.boe, k: "objeto", extra: n.boe.size >= 20 ? " alerta" : "" },
    { v: exaltadas, t: "exaltadas", i: ICONO_CIFRA.exaltadas, k: "logro" },
    { v: p.monturas.length, t: "monturas", i: ICONO_CIFRA.monturas, k: "hechizo" },
    { v: p.hk, t: "HK", i: ICONO_CIFRA.hk, k: "hechizo" },
    { v: p.honor, t: "honor", i: ICONO_CIFRA.honor, k: "objeto" },
    { v: p.arena, t: "Puntos de arena", i: ICONO_CIFRA.arena, k: "logro" },
    { v: p.oro, t: "oro", i: ICONO_CIFRA.oro, k: "objeto" },
  ].map((x) => `<div class="cifra${x.extra || ""}">
      <div class="cifra-topo">${etiquetaIcono(x.i, x.k, "mini")}<b>${esc(x.v)}</b></div>
      <span>${x.t}</span></div>`).join("") + cifrasProfesiones;

  const repFilas = p.reps.slice().sort((a, b) => b.valor - a.valor);
  const repHtml = repFilas.length
    ? `<div class="barra-lista">${repFilas.map((x) => {
        const ex = x.valor >= 42000;
        return `<div class="barra-fila${ex ? " exaltada" : ""}">
          <span class="barra-nombre">${esc(x.nombre)}</span>
          <span class="barra${ex ? " exaltada" : ""}"><i style="width:${Math.min(100, (x.valor / 42000) * 100).toFixed(1)}%"></i>${
            ex ? '<b class="barra-tag">EXALTADO</b>' : ""}</span>
          <span class="valor">${x.valor}</span>
        </div>`;
      }).join("")}</div>`
    : `<p class="vacio">Sin tabla de reputaciones.</p>`;

  // Las habilidades van por bloques: clase, profesiones, armas/armaduras,
  // idiomas y el resto, cada uno con su separador.
  const porGrupo = new Map();
  for (const h of skills) {
    const g = grupoHabilidad(h.nombre, h.enlace);
    if (!porGrupo.has(g)) porGrupo.set(g, []);
    porGrupo.get(g).push(h);
  }
  const skillHtml = skills.length
    ? GRUPOS_HABILIDAD.filter((g) => porGrupo.has(g.id)).map((g) => `
        <p class="sub-titulo">${esc(g.nombre)}</p>
        <div class="barra-lista">${porGrupo.get(g.id).map((h) => barraFila(
          h.nombre, h.actual, h.max, h.actual >= h.max ? "completa" : "", ` / ${h.max}`,
          etiquetaIcono(iconoHabilidad(h.nombre, h.enlace), "hechizo", "mini"))).join("")}</div>`).join("")
    : `<p class="vacio">Sin tabla de habilidades.</p>`;

  const emblemasHtml = p.emblemas.length
    ? `<div class="chips">${p.emblemas.map((e) => {
        const enlace = enlaceWowhead("objeto", e.id);
        const nombre = e.nombre
          ? esc(e.nombre)
          : `<a class="nombre-objeto" href="${esc(enlace)}" target="_blank" rel="noopener noreferrer"
                title="Moneda no identificada · abrir en Wowhead">ID ${e.id}</a>`;
        return `<span class="chip emblema">${etiquetaIcono(iconoItem(e.id) || "inv_misc_questionmark", "objeto", "mini", enlace)}
          ${nombre} <b>×${e.cantidad}</b></span>`;
      }).join("")}</div>`
    : `<p class="vacio">Sin emblemas.</p>`;

  const monturasHtml = p.monturas.length
    ? `<div class="chips">${p.monturas.map((id) => `
        <a class="chip montura" href="${esc(enlaceWowhead("hechizo", id))}" target="_blank"
           rel="noopener noreferrer" title="Abrir en Wowhead">${etiquetaIcono(iconoSpell(id), "hechizo", "mini")}ID ${id}</a>`).join("")}</div>`
    : `<p class="vacio">Sin monturas ni compañeros.</p>`;

  const hechizosHtml = p.hechizos.length
    ? `<div class="chips">${p.hechizos.map((id) => `
        <a class="chip hechizo" href="${esc(enlaceWowhead("hechizo", id))}" target="_blank"
           rel="noopener noreferrer" title="Abrir en Wowhead">${etiquetaIcono(iconoSpell(id), "hechizo", "mini")}ID ${id}</a>`).join("")}</div>`
    : `<p class="vacio">Sin hechizos de clase.</p>`;

  const logsHtml = p.logs.length
    ? `<div class="linea-tiempo">${agruparEntregas(p.logs).map((l) => {
        const items = l.items || [];
        if (!items.length) {
          return `<div class="evento">
            <time>${esc(l.fecha)}</time>
            <span>${esc(l.estado)}</span>
          </div>`;
        }
        // La entrega se anota como "[id - cantidad]" repetido: se cambia por
        // una lista legible con el nombre de cada objeto y su cantidad.
        const titulo = l.estado.replace(/\s*Entrega de items:.*$/i, " Entrega de items").trim();
        const total = items.reduce((suma, it) => suma + it.cantidad, 0);
        const lista = items.map((it) => {
          const nombre = nombreObjeto(it.id, nombresFicha) || "Sin nombre";
          return `<a class="entrega-item" data-objeto="${it.id}" data-cantidad="${it.cantidad}"
                     href="${esc(enlaceWowhead("objeto", it.id))}"
                     target="_blank" rel="noopener noreferrer"
                     title="${esc(nombre)} · ${it.cantidad} ud. · abrir en Wowhead"
                   >${etiquetaIcono(iconoItem(it.id) || "inv_misc_questionmark", "objeto", "mini")}<span class="entrega-id">[${it.id}]</span><span class="entrega-nombre">${esc(nombre)}</span><b class="entrega-cantidad">×${it.cantidad}</b></a>`;
        }).join("");
        return `<div class="evento evento-entrega">
          <div class="entrega">
            <div class="entrega-cabecera">
              <time>${esc(l.fecha)}</time>
              <span class="entrega-titulo">${esc(titulo)}</span>
              <span class="entrega-total">${items.length} objetos · ${total} ud.</span>
            </div>
            <div class="entrega-items">${lista}</div>
          </div>
        </div>`;
      }).join("")}</div>`
    : `<p class="vacio">Sin bitácora de migración.</p>`;

  const estado = p.estadoMigracion
    ? `<div class="aviso" style="margin-bottom:14px"><b>Estado en la página:</b> ${esc(p.estadoMigracion)}</div>`
    : "";

  return estado + `
    <div class="perfil">
      <div class="ficha">
        <div class="ficha-izq">
          <div class="ficha-nombre">
            ${iconoSvgClase(p.clase)}
            <div class="nombre-grande">${nombreClase(p)}</div>
          </div>
          <div class="ficha-sub">${esc(p.reino || "?")} · ${esc(p.clase || "?")} ${esc(p.raza || "?")} · nivel ${p.nivel || "?"}</div>
          <div class="ficha-datos">
            <div><span>PJ remoto</span><b>${datoCopiar(p.remoto, "PJ remoto")}</b></div>
            <div><span>Reino de origen</span><b>${esc(p.reinoOrigen || "—")}</b></div>
            <div><span>Servidor</span><b>${datoCopiar(p.servidorOrigen, "servidor")}</b></div>
            <div><span>Locale · Build</span><b>${esc(p.locale || "—")} · ${esc(p.build || "—")}</b></div>
            <div><span>Género</span><b>${etiquetaIcono(iconoGenero(p.raza, p.genero), "logro", "genero")}${esc(p.genero || "—")}</b></div>
            <div><span>Extraído</span><b>${esc(p.extraido || "—")}</b></div>
          </div>
          <div class="plantillas" role="group" aria-labelledby="plantillas-titulo">
            <span class="plantillas-titulo" id="plantillas-titulo">Plantillas</span>
            <div class="plantillas-botones">
              <button type="button" class="copiar-excel" data-plantilla="excel"
                      title="Copiar fila para Excel: nombre externo, clase, raza, servidor, Nivel 10 y nombre interno"
                      aria-label="Copiar fila para Excel">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                     stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11 4"/>
                  <path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07L13 19"/>
                </svg>
                <span>Excel de trabajo</span>
              </button>
              <button type="button" class="copiar-mensaje" data-plantilla="mensaje"
                      title="Copiar mensaje de reclamación para el foro"
                      aria-label="Copiar mensaje de reclamación para el foro">
                <img class="icono-mensaje" src="iconos/inv_letter_02.jpg" alt="" width="16" height="16">
                <span>Mensajería</span>
              </button>
              <button type="button" class="copiar-aceptado" data-plantilla="aceptado"
                      title="Copiar mensaje de reclamación aceptada"
                      aria-label="Copiar mensaje de reclamación aceptada">
                <img class="icono-mensaje" src="iconos/inv_scroll_14.jpg" alt="" width="16" height="16">
                <span>Aceptada Foro</span>
              </button>
              <button type="button" class="copiar-rechazado" data-plantilla="rechazado"
                      title="Copiar mensaje de reclamación rechazada"
                      aria-label="Copiar mensaje de reclamación rechazada">
                <img class="icono-mensaje" src="iconos/inv_scroll_16.jpg" alt="" width="16" height="16">
                <span>Rechazada Foro</span>
              </button>
              <span class="copiar-aviso aviso-excel">Fila copiada</span>
              <span class="copiar-aviso aviso-mensaje">Mensaje copiado</span>
              <span class="copiar-aviso aviso-aceptado">Aceptado copiado</span>
              <span class="copiar-aviso aviso-rechazado">Rechazado copiado</span>
            </div>
          </div>
        </div>
        <div class="cifras">
          ${cifras}
        </div>
      </div>

      <div class="tarjeta">
        <h3>Curva de logros</h3>
        ${histogramaLogros(p)}
      </div>

      <div class="rejilla-dos rejilla-reps">
        <div class="tarjeta tarjeta-reps">
          <h3>Reputaciones <span class="contador">${exaltadas} exaltada(s) · 42.000 = exaltado</span></h3>
          ${repHtml}
        </div>
        <div class="tarjeta">
          <h3>Habilidades</h3>
          ${skillHtml}
        </div>
      </div>

      <div class="rejilla-dos">
        <div class="tarjeta">
          <h3>Emblemas</h3>
          ${emblemasHtml}
        </div>
        <div class="tarjeta">
          <h3>Monturas y compañeros · Hechizos de clase</h3>
          <p class="sub-titulo">Monturas y compañeros</p>
          ${monturasHtml}
          <p class="sub-titulo">Hechizos</p>
          ${hechizosHtml}
        </div>
      </div>

      <div class="tarjeta">
        <h3>Bitácora de la migración</h3>
        ${logsHtml}
      </div>
    </div>`;
}

// ------------------------------------------------------------------- logros
function renderLogros(p, r) {
  const n = numeros(p, r);
  const filas = [];
  for (const [id, f] of p.logros) {
    const clave = LOGROS_CLAVE[id];
    const marca = n.ids.has(id)
      ? '<span class="chip mini alerta">en un hallazgo</span>' : "";
    filas.push({ id, nombre: p.nombres.get(id) || String(id), fecha: f, clave, marca });
  }
  filas.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.id - b.id));

  const cuerpo = filas.map((x) => `
    <tr data-busca="${esc(plano(x.nombre))}" data-id="${x.id}" data-fecha="${esc(x.fecha)}" data-filtros="${filtrosDeLogro(x.id)}">
      <td class="celda-icono">${etiquetaIcono(iconoLogro(x.id), "logro", "", enlaceWowhead("logro", x.id), x.id)}</td>
      <td class="num">${x.id}</td>
      <td>${esc(x.nombre)} ${x.clave ? `<span class="chip mini">${esc(x.clave)}</span>` : ""} ${x.marca}</td>
      <td class="celda-fecha">${x.fecha ? `<time datetime="${esc(x.fecha)}">${esc(x.fecha)}</time>` : "—"}</td>
    </tr>`).join("");

  const filtros = [
    ["", "Todos"], ["icc", "ICC"], ["toc", "ToC"], ["ulduar", "Ulduar"],
    ["halion", "Halion"], ["mazmorra", "Mazmorra"], ["pvp", "PvP"],
  ];

  return `
    <div class="buscador">
      <input id="buscar-logros" type="search" placeholder="Buscar por nombre o ID…">
      <div class="filtros" id="filtros-logros">
        ${filtros.map(([k, t]) => `<button class="filtro${k === _filtro.raid ? " activo" : ""}" data-f="${k}"
          title="${k === "" ? "Ver todos los logros" : "Ver solo los logros de " + t}">${t}</button>`).join("")}
      </div>
      <span class="pie-mini" id="cuenta-logros">${filas.length} logros</span>
    </div>
    <div class="tarjeta">
      <h3>Curva de logros</h3>
      ${histogramaLogros(p)}
    </div>
    <div class="tabla-wrap">
      <table class="tabla">
        <thead><tr>
          <th></th>
          <th class="orden" data-orden="id" aria-sort="none" title="Ordenar por ID">ID</th>
          <th>Logro</th>
          <th class="orden" data-orden="fecha" aria-sort="none" title="Ordenar por fecha">Fecha</th>
        </tr></thead>
        <tbody id="tabla-logros">${cuerpo}</tbody>
      </table>
    </div>`;
}

// ------------------------------------------------------------------ objetos
// Estado del objeto en el catalogo del juego (web/casillas.js):
//   "casilla"  -> la clave de la casilla que ocupa
//   "material" -> esta en el catalogo pero no es equipable
//   "fuera"     -> no esta en el catalogo
function estadoCasilla(id) {
  if (typeof CASILLAS_CODIGO !== "string") return "fuera";
  const letra = CASILLAS_CODIGO[id];
  if (!letra || letra === ".") return "fuera";
  if (letra === "-") return "material";
  return "casilla";
}

// Casilla que ocupa un objeto en el personaje. "" si no se sabe.
function casillaDe(id) {
  if (estadoCasilla(id) !== "casilla") return "";
  const letra = CASILLAS_CODIGO[id];
  return CASILLAS_CLAVE[letra.charCodeAt(0) - 97] || "";
}

// Nombre visible de la casilla ("Muñecas", "Arma"...).
function nombreCasilla(clave) {
  const i = CASILLAS_CLAVE.indexOf(clave);
  return i >= 0 ? CASILLAS[i] : clave;
}

// Filtros que le corresponden a un objeto: los mismos para la tabla y para
// la vista de equipo, para que las dos vistas coincidan.
function clavesFiltro(o, n) {
  return [n.boe.has(o.id) ? "boe" : "", n.objs.has(o.id) ? "hallazgo" : "",
          o.ilvl === 277 ? "277" : "", o.ilvl === 264 ? "264" : "",
          o.ilvl >= 245 && o.ilvl <= 258 ? "245-258" : "", o.ilvl === 232 ? "232" : "",
          o.ilvl >= 226 && o.ilvl <= 239 ? "226-239" : "",
          o.ilvl >= 200 && o.ilvl <= 213 ? "200-213" : "",
          FUENTES[String(o.id)] ? "banda" : "",
          /CANCELADO/i.test(o.opcion || "") ? "cancelado" : ""].filter(Boolean);
}

function etiquetasObjeto(o, n) {
  const et = [];
  if (n.boe.has(o.id)) et.push('<span class="chip mini boe">BoE</span>');
  if (n.objs.has(o.id)) et.push('<span class="chip mini alerta">en un hallazgo</span>');
  if (o.ilvl === 277) et.push('<span class="chip mini">277</span>');
  if (o.ilvl >= 245 && o.ilvl <= 258) et.push(`<span class="chip mini">${o.ilvl}</span>`);
  const f = FUENTES[String(o.id)];
  if (f && f.jefe) et.push(`<span class="chip mini fuente">${esc(f.jefe.replace(/ \(\d\)$/, ""))}</span>`);
  return et.join(" ");
}

function renderObjetos(p, r) {
  const n = numeros(p, r);
  const cuerpo = p.objetos.map((o) => {
    const enlace = enlaceWowhead("objeto", o.id);
    // Si la página no trae el nombre (objeto fuera de la BD), se muestra el
    // ID enlazado a Wowhead y un icono de reserva.
    const nombre = o.nombre
      ? esc(o.nombre)
      : `<a class="nombre-objeto" href="${esc(enlace)}" target="_blank" rel="noopener noreferrer"
            title="Objeto no identificado · abrir en Wowhead">ID ${o.id}</a>`;
    return `
    <tr data-busca="${esc((o.nombre || "").toLowerCase())} ${o.id}"
        data-id="${o.id}" data-ilvl="${o.ilvl || 0}"
        data-filtros="${clavesFiltro(o, n).join(" ")}">
      <td class="celda-icono">${etiquetaIcono(iconoItem(o.id) || "inv_misc_questionmark", "objeto", "", enlace)}</td>
      <td class="num">${o.id}</td>
      <td>${nombre} ${etiquetasObjeto(o, n)}</td>
      <td class="num">${o.cantidad}</td>
      <td class="num">${o.ilvl || "—"}</td>
      <td class="estado-op">${o.opcion && o.opcion !== "-" ? esc(o.opcion) : ""}</td>
    </tr>`;
  }).join("");

  const filtros = [
    ["", "Todos"], ["boe", "BoE"], ["hallazgo", "En un hallazgo"], ["277", "ilvl 277"],
    ["264", "ilvl 264"], ["245-258", "ilvl 245 a 258"], ["232", "ilvl 232"],
    ["226-239", "ilvl 226 a 239"], ["200-213", "ilvl 200 a 213"],
    ["banda", "De banda"], ["cancelado", "Cancelados"],
  ];

  return `
    <div class="modo-objetos">
      <span class="modo-etiqueta">Vista</span>
      <div class="filtros" id="modos-objetos">
        <button class="filtro" data-modo="lista">Lista</button>
        <button class="filtro" data-modo="equipo">Equipo</button>
      </div>
    </div>
    <div class="buscador">
      <input id="buscar-objetos" type="search" placeholder="Buscar objeto o ID…">
      <div class="filtros" id="filtros-objetos">
        ${filtros.map(([k, t]) => `<button class="filtro${k === "" ? " activo" : ""}" data-f="${k}">${t}</button>`).join("")}
      </div>
      <span class="pie-mini" id="cuenta-objetos">${p.objetos.length} objetos</span>
    </div>
    <div id="vista-lista-objetos">
      <div class="tabla-wrap">
        <table class="tabla">
          <thead><tr><th></th><th>ID</th><th>Objeto</th><th>Cant.</th>
            <th class="orden" data-orden="ilvl" aria-sort="none" title="Ordenar por ilvl">ilvl</th>
            <th>Estado</th></tr></thead>
          <tbody id="tabla-objetos">${cuerpo}</tbody>
        </table>
      </div>
    </div>
    <div id="vista-equipo-objetos" class="equipo" hidden></div>`;
}

// ------------------------------------------------------------- vista equipo
// Los objetos del inventario, repartidos por la casilla que ocupan. Cada
// casilla es una tarjeta con su nombre y los objetos que le tocan, para que
// se vea de un vistazo como esta vestido el personaje.
const GRUPOS_EQUIPO = [
  { titulo: "Armadura", claves: ["cabeza", "cuello", "hombros", "espalda", "pecho",
                                  "tabardo", "camisa", "manos", "muñecas", "cintura",
                                  "piernas", "pies"] },
  { titulo: "Accesorios", claves: ["anillo", "abalorio", "reliquia"] },
  { titulo: "Armas", claves: ["arma", "escudo", "distancia"] },
  { titulo: "Otros", claves: ["bolsa", "desconocido"] },
];

// Un objeto dentro de una casilla: icono, nombre, ilvl y cantidad.
function filaEquipo(o) {
  const enlace = enlaceWowhead("objeto", o.id);
  const nombre = o.nombre
    ? esc(o.nombre)
    : `<a href="${esc(enlace)}" target="_blank" rel="noopener noreferrer"
          title="Objeto no identificado · abrir en Wowhead">ID ${o.id}</a>`;
  const etiquetas = [
    o.ilvl ? `<span class="chip mini">${o.ilvl}</span>` : "",
    o.cantidad > 1 ? `<span class="chip mini">x${o.cantidad}</span>` : "",
  ].filter(Boolean).join("");
  return `<li class="objeto-equipo">
    ${etiquetaIcono(iconoItem(o.id) || "inv_misc_questionmark", "objeto", "", enlace)}
    <span class="objeto-equipo-texto">
      <span class="objeto-equipo-nombre">${nombre}</span>
      ${etiquetas ? `<span class="objeto-equipo-tags">${etiquetas}</span>` : ""}
    </span>
  </li>`;
}

// Una casilla del personaje, con lo que el personaje lleva en ella.
function tarjetaCasilla(clave, objetos) {
  const cuerpo = objetos.length
    ? `<ul class="casilla-items">${objetos.map(filaEquipo).join("")}</ul>`
    : `<p class="casilla-vacia">vacío</p>`;
  return `<div class="casilla${objetos.length ? " con-objetos" : ""}">
    <div class="casilla-cabecera">
      <span class="casilla-nombre">${esc(nombreCasilla(clave))}</span>
      <span class="casilla-cuenta">${objetos.length}</span>
    </div>
    ${cuerpo}
  </div>`;
}

// La vista de equipo completa, respetando el buscador y el filtro activo.
function renderEquipo(p, n, consulta, filtro) {
  const q = (consulta || "").trim().toLowerCase();
  const porCasilla = new Map();
  const materiales = [];
  const fuera = [];
  for (const o of p.objetos) {
    const texto = `${(o.nombre || "").toLowerCase()} ${o.id}`;
    if (q && !texto.includes(q)) continue;
    if (filtro && !clavesFiltro(o, n).includes(filtro)) continue;
    const estado = estadoCasilla(o.id);
    if (estado === "material") { materiales.push(o); continue; }
    if (estado === "fuera") { fuera.push(o); continue; }
    const clave = casillaDe(o.id);
    if (!clave) { fuera.push(o); continue; }
    if (!porCasilla.has(clave)) porCasilla.set(clave, []);
    porCasilla.get(clave).push(o);
  }

  const grupos = GRUPOS_EQUIPO.map((g) => {
    const tarjetas = g.claves.map((c) => tarjetaCasilla(c, porCasilla.get(c) || []));
    const total = g.claves.reduce((s, c) => s + (porCasilla.get(c) || []).length, 0);
    return `<section class="grupo-equipo">
      <h4 class="grupo-equipo-titulo">${esc(g.titulo)}<span class="grupo-equipo-cuenta">${total}</span></h4>
      <div class="rejilla-casillas">${tarjetas.join("")}</div>
    </section>`;
  }).join("");

  // Materiales y objetos fuera del catalogo: no ocupan ninguna casilla, pero
  // se listan al final para que no se pierdan de vista.
  const gruposResto = [];
  if (materiales.length) {
    gruposResto.push({ titulo: "No equipables", lista: materiales });
  }
  if (fuera.length) {
    gruposResto.push({ titulo: "Fuera del catálogo", lista: fuera });
  }
  const restos = gruposResto.map((g) => `    <section class="grupo-equipo">
      <h4 class="grupo-equipo-titulo">${esc(g.titulo)}<span class="grupo-equipo-cuenta">${g.lista.length}</span></h4>
      <div class="rejilla-casillas">
        <div class="casilla con-objetos casilla-larga">
          <ul class="casilla-items">${g.lista.map(filaEquipo).join("")}</ul>
        </div>
      </div>
    </section>`).join("");

  if (!porCasilla.size && !materiales.length && !fuera.length) {
    return { html: `<p class="equipo-vacio">Ningún objeto encaja en el filtro actual.</p>`,
             casillas: 0, conCasilla: 0, restos: 0 };
  }
  const casillas = [...porCasilla.values()].filter((l) => l.length).length;
  const conCasilla = [...porCasilla.values()].reduce((s, l) => s + l.length, 0);
  return {
    html: grupos + restos,
    casillas,
    conCasilla,
    restos: materiales.length + fuera.length,
  };
}

// -------------------------------------------------------------------- pintado
const VISTAS = {
  perfil: renderPerfil,
  logros: renderLogros,
  objetos: renderObjetos,
  resumen: renderResumen,
};

// Estado del resultado actual, para poder repintar cuando lleguen los ids.
let _actual = null;
let _vistaActual = "perfil";
let _yaMostrado = false;
// La entrada escalonada solo se hace al analizar; el repintado que trae los
// iconos reutiliza el mismo HTML y no debe volver a animar.
let _primeraPintada = false;
// Lo que el revisor ha escrito o filtrado: sobrevive a los repintados.
const _filtro = { logros: "", raid: "", objetos: "", tipoObjeto: "", modoObjetos: "lista" };
// Orden de la tabla de logros: por fecha por defecto.
const _ordenLogros = { campo: "fecha", dir: 1 };
// Orden de la tabla de objetos: el de la página hasta que se pulsa ilvl.
const _ordenObjetos = { campo: "", dir: -1 };

// --------------------------------------------------------------- duplicados
// Cada análisis registra la ficha en el servidor y este responde con los
// perfiles guardados que coinciden en las tres fechas de logro. El
// resultado se muestra siempre en la barra de pestañas: en rojo si hay
// coincidencias y en verde si no las hay. Si la API no responde, se avisa
// de que la ficha no se pudo comprobar.
let _coincidencias = [];
// estado: "inicial" | "comprobando" | "ok" | "error" | "omitido"
// guardado: true si la ficha se insertó ahora; false si ya estaba.
// fechas: cuántas de las tres fechas tiene la ficha (hacen falta las tres para
// poder comparar).
let _registro = { estado: "inicial", guardado: null, fechas: 0 };

// La web principal está en Vercel; el respaldo de GitHub Pages apunta a la API
// de Vercel. En local o con file:// no se envía nada.
function _apiMigraciones() {
  const host = location.hostname;
  if (/(^|\.)vercel\.app$/i.test(host)) return "/api/migraciones";
  if (/(^|\.)github\.io$/i.test(host)) return "https://migrationsentinel.vercel.app/api/migraciones";
  return "";
}

function _fechaCorta(valor) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valor || ""));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "—";
}

function _textoGuardado(guardado) {
  return guardado ? "Ficha guardada como nueva." : "Esta ficha ya estaba registrada.";
}

async function _registrarMigracion(p) {
  const url = _apiMigraciones();
  const datos = typeof datosMigracion === "function" ? datosMigracion(p) : null;
  if (!url || !datos) {
    _registro = { estado: "omitido", guardado: null };
    _pintarEstadoRegistro();
    return;
  }

  const fechas = [datos.fechaNivel10, datos.fechaNivel80, datos.fechaLogro891]
    .filter(Boolean).length;
  _registro = { estado: "comprobando", guardado: null, fechas };
  _coincidencias = [];
  _pintarEstadoRegistro();

  const seq = _analisisSeq;
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
      keepalive: true,
    });
    const respuesta = await r.json().catch(() => null);
    if (!r.ok || !respuesta || respuesta.ok !== true) throw new Error("respuesta no válida");
    if (seq !== _analisisSeq) return;     // ya hay otro análisis en pantalla
    _registro = { estado: "ok", guardado: respuesta.guardado === true, fechas };
    _coincidencias = Array.isArray(respuesta.duplicados) ? respuesta.duplicados : [];
  } catch (e) {
    if (seq !== _analisisSeq) return;
    _registro = { estado: "error", guardado: null, fechas };
    _coincidencias = [];
  }
  _pintarEstadoRegistro();
}

function _pintarEstadoRegistro() {
  const barra = $("#resultado > .pestanas");
  if (!barra) return;
  const anterior = barra.querySelector(".pestana-registro");
  if (anterior) anterior.remove();

  const { estado, guardado, fechas } = _registro;
  const clickable = estado === "ok";
  if (!clickable && estado !== "comprobando" && estado !== "error") return;

  const total = _coincidencias.length;
  const conAviso = clickable && total > 0;
  const sinDatos = clickable && !conAviso && fechas < 3;
  const pill = document.createElement(clickable ? "button" : "span");
  pill.className = "pestana pestana-registro";

  if (clickable) {
    pill.type = "button";
    pill.setAttribute("aria-haspopup", "dialog");
    pill.addEventListener("click", _abrirRegistro);
  } else {
    pill.setAttribute("role", "status");
  }

  if (estado === "comprobando") {
    pill.classList.add("comprobando");
    pill.textContent = "Comprobando…";
    pill.title = "Consultando el registro de migraciones…";
  } else if (estado === "error") {
    pill.classList.add("error");
    pill.textContent = "Sin comprobar";
    pill.title = "No se pudo contactar con el registro: la ficha no se guardó ni se comparó.";
  } else if (sinDatos) {
    pill.classList.add("sin-datos");
    pill.innerHTML =
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ` +
      `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
      `<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/></svg>` +
      `Faltan fechas para comparar`;
    pill.title = `${_textoGuardado(guardado)} La ficha no tiene las tres fechas de logro (Nivel 10, Nivel 80 y ¡Arre!).`;
    pill.setAttribute("aria-label", "Faltan fechas para comparar. " + _textoGuardado(guardado));
  } else if (conAviso) {
    pill.classList.add("aviso");
    pill.innerHTML =
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" ` +
      `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
      `<path d="M12 3 2.6 19.2h18.8L12 3Z"/><path d="M12 9v4.6"/><path d="M12 16.8h.01"/></svg>` +
      `Coincidencias <span class="contador">${total}</span>`;
    pill.title = `${_textoGuardado(guardado)} ${total} ficha${total === 1 ? "" : "s"} con fechas coincidentes.`;
    pill.setAttribute("aria-label",
      `${total} perfil${total === 1 ? "" : "es"} guardado${total === 1 ? "" : "s"} con fechas coincidentes. ` +
      _textoGuardado(guardado));
  } else {
    pill.classList.add("limpio");
    pill.innerHTML =
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ` +
      `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
      `<path d="m5 12 4.5 4.5L19 7"/></svg>` +
      `Sin coincidencias`;
    pill.title = `${_textoGuardado(guardado)} No hay otras fichas con estas fechas.`;
    pill.setAttribute("aria-label", "Sin coincidencias. " + _textoGuardado(guardado));
  }

  barra.appendChild(pill);
}

function _cerrarRegistro() {
  const fondo = $("#modal-registro");
  if (!fondo) return;
  fondo.remove();
  document.body.classList.remove("con-modal");
  document.removeEventListener("keydown", _teclaRegistro);
  const pill = $("#resultado .pestana-registro.aviso, #resultado .pestana-registro.limpio, " +
                "#resultado .pestana-registro.sin-datos");
  if (pill) pill.focus({ preventScroll: true });
}

function _teclaRegistro(evento) {
  if (evento.key === "Escape") _cerrarRegistro();
}

function _filaCoincidencia(d) {
  const fechas = new Set(d.fechasCoincidentes || []);
  const dato = (clave, etiqueta) => {
    const coincide = fechas.has(clave);
    return `<div class="coincidencia-dato${coincide ? " coincide" : ""}">
      <span class="coincidencia-etiqueta">${etiqueta}</span>
      <span class="coincidencia-valor">${esc(_fechaCorta(d[clave === "nivel10" ? "fechaNivel10"
        : clave === "nivel80" ? "fechaNivel80" : "fechaLogro891"]))}</span>
    </div>`;
  };
  const externo = d.nombreExterno && plano(d.nombreExterno) !== plano(d.nombreInterno)
    ? `<span class="coincidencia-externo">antes ${esc(d.nombreExterno)}</span>` : "";
  const n = d.coincidencias || 0;

  // El nombre abre el listado de migraciones de NaerZone buscando ese personaje.
  const color = colorClase(d.clase);
  const estilo = color ? ` style="color:${color}"` : "";
  const busqueda = "https://naerzone.com/admin07/migraciones-buscador-lista.php?r=t" +
    "&cPalabra=" + encodeURIComponent(d.nombreInterno || "") + "&cBuscar=nombreRean";
  const titulo = `Buscar ${d.nombreInterno} en el listado de migraciones de NaerZone`;

  return `<article class="coincidencia">
    <header class="coincidencia-cabecera">
      <div>
        <h4><a class="coincidencia-nombre" href="${esc(busqueda)}" target="_blank"
          rel="noopener noreferrer"${estilo} title="${esc(titulo)}"
          aria-label="${esc(titulo)} (se abre en otra pestaña)">${esc(d.nombreInterno)}</a></h4>
        ${externo}
      </div>
      <span class="coincidencia-clase">${esc(d.clase || "Sin clase")}</span>
    </header>
    <div class="coincidencia-fechas">
      ${dato("nivel10", "Nivel 10")}
      ${dato("nivel80", "Nivel 80")}
      ${dato("logro891", "¡Arre!")}
    </div>
    <p class="coincidencia-resumen">${n} de 3 fechas coinciden con la ficha analizada.</p>
  </article>`;
}

function _abrirRegistro() {
  if (_registro.estado !== "ok") return;
  _cerrarRegistro();

  const total = _coincidencias.length;
  const hay = total > 0;
  const sinDatos = !hay && _registro.fechas < 3;
  const guardado = _registro.guardado;

  const fondo = document.createElement("div");
  fondo.className = "modal-fondo";
  fondo.id = "modal-registro";
  fondo.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-registro-titulo">
    <div class="modal-cabecera">
      <h3 id="modal-registro-titulo">${hay ? "Posibles duplicados"
        : sinDatos ? "Faltan fechas para comparar" : "Sin coincidencias"}</h3>
      <button type="button" class="modal-cerrar" aria-label="Cerrar">×</button>
    </div>
    <p class="modal-intro">${hay
      ? "Estas fichas ya guardadas coinciden en las tres fechas de logro con la que " +
        "acabas de analizar. Puede ser el mismo personaje con otro nombre; revísalas antes " +
        "de aceptar la migración."
      : sinDatos
      ? "La ficha no tiene las tres fechas de logro (Nivel 10, Nivel 80 y " +
        "¡Arre!), así que no se puede comparar por fechas con las demás. Se ha guardado " +
        "igualmente."
      : "Ninguna otra ficha guardada de la misma clase coincide en las tres fechas de " +
        "logro con esta. Si el personaje ya existía con otro nombre, no se ha encontrado por " +
        "sus logros."}</p>
    <p class="modal-guardado ${guardado ? "nueva" : "existente"}">
      ${guardado ? "✔ Ficha guardada como nueva en el registro."
                 : "• Esta ficha ya estaba en el registro; no se ha duplicado."}
    </p>
    ${hay ? `<div class="modal-lista">${_coincidencias.map(_filaCoincidencia).join("")}</div>` : ""}
    <div class="modal-pie">
      <button type="button" class="secundario modal-aceptar">Cerrar</button>
    </div>
  </div>`;

  document.body.appendChild(fondo);
  document.body.classList.add("con-modal");
  fondo.addEventListener("click", (evento) => {
    if (evento.target === fondo) _cerrarRegistro();
  });
  fondo.querySelector(".modal-cerrar").addEventListener("click", _cerrarRegistro);
  fondo.querySelector(".modal-aceptar").addEventListener("click", _cerrarRegistro);
  document.addEventListener("keydown", _teclaRegistro);
  fondo.querySelector(".modal-aceptar").focus();
}

// Reordena las filas ya pintadas, así no se pierde ni la búsqueda ni nada de
// lo que esté filtrado.
function _ordenarLogros() {
  const tbody = $("#tabla-logros");
  if (!tbody) return;
  const { campo, dir } = _ordenLogros;
  const filas = Array.from(tbody.rows);
  filas.sort((a, b) => {
    if (campo === "id") return (Number(a.dataset.id) - Number(b.dataset.id)) * dir;
    if (a.dataset.fecha === b.dataset.fecha) return Number(a.dataset.id) - Number(b.dataset.id);
    return (a.dataset.fecha < b.dataset.fecha ? -1 : 1) * dir;
  });
  const frag = document.createDocumentFragment();
  for (const f of filas) frag.appendChild(f);
  tbody.appendChild(frag);

  $$("#vista-logros th[data-orden]").forEach((th) => {
    const activa = th.dataset.orden === campo;
    th.classList.toggle("ordenado", activa);
    if (activa) th.dataset.dir = dir > 0 ? "asc" : "desc";
    else delete th.dataset.dir;
    th.setAttribute("aria-sort", activa ? (dir > 0 ? "ascending" : "descending") : "none");
  });
}

function _ordenarObjetos() {
  const tbody = $("#tabla-objetos");
  const th = $("#vista-objetos th[data-orden='ilvl']");
  if (!tbody || !th) return;
  const { campo, dir } = _ordenObjetos;

  if (campo === "ilvl") {
    const filas = Array.from(tbody.rows);
    filas.sort((a, b) => {
      const va = Number(a.dataset.ilvl) || 0;
      const vb = Number(b.dataset.ilvl) || 0;
      if (va === vb) return Number(a.dataset.id) - Number(b.dataset.id);
      return (va - vb) * dir;
    });
    const frag = document.createDocumentFragment();
    for (const f of filas) frag.appendChild(f);
    tbody.appendChild(frag);
  }

  const activa = campo === "ilvl";
  th.classList.toggle("ordenado", activa);
  if (activa) th.dataset.dir = dir > 0 ? "asc" : "desc";
  else delete th.dataset.dir;
  th.setAttribute("aria-sort", activa ? (dir > 0 ? "ascending" : "descending") : "none");
}

// ------------------------------------------------------------------ armería
// Acceso a la armería del servidor externo. Solo se muestra para fichas de
// Warmane o Aura; la detección vive en motor.js (armeriaDe).
const ICONO_ARMERIA = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 3 19 5.6v4.9c0 4.4-2.8 7.6-7 9.5-4.2-1.9-7-5.1-7-9.5V5.6L12 3Z"/>
  <path d="M12 8v5.3M9.7 10.3 12 8l2.3 2.3"/>
</svg>`;
const ICONO_ABRIR = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M7 17 17 7M9 7h8v8"/>
</svg>`;

function _ocultarArmeria() {
  const caja = $("#armerias");
  if (!caja) return;
  caja.hidden = true;
  caja.textContent = "";
  delete caja.dataset.url;
  caja.classList.remove("entra-armeria");
  const cabecera = $(".cabecera");
  if (cabecera) cabecera.classList.remove("con-armeria");
}

function _actualizarArmeria(p) {
  const caja = $("#armerias");
  if (!caja) return;
  const armeria = (typeof armeriaDe === "function") ? armeriaDe(p) : null;
  if (!armeria) { _ocultarArmeria(); return; }
  // Si ya está el enlace de este mismo perfil no se vuelve a animar: pintar()
  // se repite cuando termina de cargar el mapa de iconos.
  if (caja.dataset.url === armeria.url && !caja.hidden) return;

  const nombre = String(p.remoto || "").trim();
  const enlace = document.createElement("a");
  enlace.className = "armeria";
  enlace.href = armeria.url;
  enlace.target = "_blank";
  enlace.rel = "noopener noreferrer";
  enlace.title = `Abrir el perfil de ${nombre} en la armería de ${armeria.servidor}`;
  enlace.setAttribute("aria-label", enlace.title + " (se abre en otra pestaña)");
  enlace.innerHTML =
    `<span class="armeria-icono" aria-hidden="true">${ICONO_ARMERIA}</span>` +
    `<span class="armeria-texto">Armería ${armeria.servidor}</span>` +
    `<span class="armeria-flecha" aria-hidden="true">${ICONO_ABRIR}</span>`;

  caja.textContent = "";
  caja.appendChild(enlace);
  caja.dataset.url = armeria.url;
  caja.hidden = false;
  const cabecera = $(".cabecera");
  if (cabecera) cabecera.classList.add("con-armeria");
  caja.classList.remove("entra-armeria");
  void caja.offsetWidth;             // reinicia la animación al cambiar de perfil
  caja.classList.add("entra-armeria");
}

function pintar(p, r) {
  _cerrarRegistro();
  _actual = { p, r };
  // La pestaña muestra el personaje en curso para distinguirla si se abren
  // varias migraciones a la vez.
  const _nombrePestana = String(p.nombre || p.remoto || "").trim();
  document.title = _nombrePestana ? `Migración ${_nombrePestana}` : TITULO_BASE;
  _coincidencias = [];
  _registro = { estado: "inicial", guardado: null, fechas: 0 };
  _actualizarArmeria(p);
  _vistaActual = "perfil";
  // Se anima la entrada de las secciones al analizar, pero no cuando luego
  // llega el mapa de iconos y se repinta.
  _primeraPintada = true;
  _filtro.logros = "";
  _filtro.raid = "";
  _filtro.objetos = "";
  _filtro.tipoObjeto = "";
  _filtro.modoObjetos = "lista";
  _ordenObjetos.campo = "";
  _ordenObjetos.dir = -1;
  _reparto(true);
  _pintarVistas();
  _avisarIds();
  _registrarMigracion(p);
}

// Reparto de anchos: con el análisis a la vista la ficha se queda en 1/3 y el
// resultado en 2/3; el botón «Ampliar» alterna sin tocar nada del análisis.
function _reparto(conResultado) {
  const rejilla = $(".rejilla");
  rejilla.classList.toggle("analizado", conResultado);
  rejilla.classList.remove("expandido");
  const b = $("#alternar-texto");
  b.hidden = !conResultado;
  b.textContent = "Ampliar";
}

// Repinta las cuatro vistas. Solo se hace al analizar y cuando llega el mapa
// de ids; cambiar de pestaña no repinta, solo muestra u oculta.
function _pintarVistas() {
  if (!_actual) return;
  const { p, r } = _actual;
  const titulos = {
    resumen: "Resumen", perfil: "Perfil", logros: "Logros", objetos: "Objetos",
  };
  const contadores = { resumen: r.hallazgos.length, perfil: 0, logros: p.logros.size, objetos: p.objetos.length };

  const pestanas = `<div class="pestanas" role="tablist">
    ${Object.keys(VISTAS).map((k) => `
      <button class="pestana${k === _vistaActual ? " activa" : ""}" data-vista="${k}" role="tab">
        ${titulos[k]}${contadores[k] ? `<span class="contador">${contadores[k]}</span>` : ""}
      </button>`).join("")}
  </div>`;

  const cuerpo = Object.keys(VISTAS).map((k) => `
    <div class="vista" id="vista-${k}"${k === _vistaActual ? "" : " hidden"}>${VISTAS[k](p, r)}</div>`).join("");

  $("#resultado").innerHTML = pestanas + cuerpo +
    `<p id="hist-vivo" class="hist-vivo" aria-live="polite" aria-atomic="true"></p>`;

  $$(".pestana").forEach((b) => b.addEventListener("click", () => {
    _vistaActual = b.dataset.vista;
    $$(".pestana").forEach((x) => x.classList.toggle("activa", x === b));
    $$(".vista").forEach((v) => {
      const activa = v.id === "vista-" + b.dataset.vista;
      v.hidden = !activa;
      // Una vista que se abandona a mitad del fundido no debe quedarse con la
      // clase puesta: al volver entraria ya "animada" y sin fundido.
      if (!activa) v.classList.remove("entra-rapido");
    });
    _ajustarReps();
    const v = $("#vista-" + b.dataset.vista);
    _fundir(v);
    // La curva de esa vista vuelve a crecer al abrirla, arrancando a la par que
    // su fundido.
    _animarCurvas(v, performance.now(), 60);
  }));

  _conectarBuscadores(p, r);
  _conectarHistogramas(p);
  _conectarCopiar(p, r);
  _pintarEstadoRegistro();
  _ajustarReps();

  if (!_yaMostrado) {
    _yaMostrado = true;
    const salida = $("#salida");
    salida.hidden = false;
    salida.classList.remove("entra-panel");
    void salida.offsetWidth;              // reinicia la animación si ya existía
    salida.classList.add("entra-panel");
    // En escritorio el resultado aparece al lado y ya está a la vista. Solo se
    // desplaza suavemente cuando la disposición es de una columna y la ficha
    // queda por debajo, para no dar un salto al cargar la plantilla.
    const caja = salida.getBoundingClientRect();
    if (caja.top > window.innerHeight * 0.4) {
      const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      salida.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "start" });
    }
  }
  _animarEntrada();
}

// Entrada de las secciones. Menos de medio segundo, solo opacidad y un
// desplazamiento minimo: no mueve la pagina ni retrasa la lectura.
const ENTRADA_MS = 260;    // lo que dura cada pieza
const ENTRADA_TOPE = 200;  // retraso maximo del escalonado: la entrada entera
                           // no pasa de ~460 ms
const CURVA_MS = 500;      // lo que tarda cada barra de la curva en subir
let _entrada = null;       // { inicio } mientras la entrada esta en curso
let _limpiezaEntrada = 0;  // plazo de seguridad que retira las clases
let _limpiezaFundido = 0;
let _limpiezaCurva = 0;
let _curvaFin = 0;

// Piezas que se escalonan: lo que el ojo lee como una seccion propia. Las
// pestañas y el aviso de estado van delante, aunque esten fuera de la vista
// activa o no siempre aparezcan.
function _piezasEntrada(vista) {
  return [
    ...document.querySelectorAll("#resultado > .pestanas"),
    ...vista.querySelectorAll(".aviso, .ficha, .veredicto, .bloque, .buscador, " +
                              ".modo-objetos, .tarjeta, .tabla-wrap, .grupo-equipo"),
  ];
}

// Aplica la animacion a las piezas. `desde` es el instante en que empezo la
// entrada: en un repintado se pasa para retomar cada pieza donde iba, con
// retrasos negativos, en vez de cortar la animacion o reiniciarla entera.
function _animarPiezas(vista, desde) {
  const piezas = _piezasEntrada(vista);
  // Con muchas piezas el escalonado se alargaria demasiado: se reparte en un
  // margen fijo y a partir de ahi todas entran a la vez.
  const paso = piezas.length > 8 ? 24 : 34;
  const transcurrido = desde ? performance.now() - desde : 0;

  // El reinicio se hace de golpe (una sola lectura de layout) en vez de forzar
  // un reflow por pieza.
  piezas.forEach((el) => el.classList.remove("entra"));
  void vista.offsetWidth;

  const puestas = [];
  piezas.forEach((el, i) => {
    const retraso = Math.round(Math.min(i * paso, ENTRADA_TOPE) - transcurrido);
    if (retraso + ENTRADA_MS <= 0) return;       // esta pieza ya termino: se queda visible
    el.style.setProperty("--entra-retraso", retraso + "ms");
    el.classList.add("entra");
    puestas.push({ el, retraso });
  });

  // La clase se quita al terminar cada pieza y, por si la animacion no llega a
  // disparar animationend, tambien con un plazo de seguridad: asi nunca queda
  // una seccion a medio aparecer.
  clearTimeout(_limpiezaEntrada);
  const plazo = Math.max(...puestas.map((x) => x.retraso), 0) + ENTRADA_MS + 150;
  _limpiezaEntrada = setTimeout(() => {
    for (const { el } of puestas) {
      el.classList.remove("entra");
      el.style.removeProperty("--entra-retraso");
    }
  }, plazo);
}

// Curva de logros: las barras suben desde la linea base hasta su altura. El
// escalonado va de izquierda a derecha y se reparte en un margen fijo, para que
// con muchos meses no se eternice. Igual que la entrada de las secciones, se
// retoma si el repintado rehace el HTML a mitad.
function _animarCurva(histograma, desde, base) {
  if (!histograma || _sinAnimacion()) return;
  const barras = [...histograma.querySelectorAll(".col i")];
  if (!barras.length) return;

  const paso = Math.min(18, 260 / barras.length);
  const transcurrido = desde ? performance.now() - desde : 0;

  barras.forEach((b) => b.classList.remove("sube"));
  void barras[0].offsetWidth;

  let ultimo = 0;
  barras.forEach((b, i) => {
    const retraso = Math.round((base || 0) + i * paso - transcurrido);
    if (retraso + CURVA_MS <= 0) return;         // ya crecio: se queda en su altura
    b.style.setProperty("--curva-retraso", retraso + "ms");
    b.classList.add("sube");
    ultimo = Math.max(ultimo, retraso);
  });

  _programarLimpiezaCurva(ultimo);
}

// Retira .sube de todas las barras, no solo de las de la ultima llamada: puede
// haber dos curvas (Perfil y Logros) animandose a la vez. El plazo es absoluto
// para que una llamada nueva no corte la limpieza de una anterior.
function _programarLimpiezaCurva(ultimoRetraso) {
  const fin = performance.now() + ultimoRetraso + CURVA_MS + 150;
  _curvaFin = Math.max(_curvaFin, fin);
  clearTimeout(_limpiezaCurva);
  _limpiezaCurva = setTimeout(() => {
    for (const b of document.querySelectorAll(".histograma .col i.sube")) {
      b.classList.remove("sube");
      b.style.removeProperty("--curva-retraso");
    }
    _curvaFin = 0;
  }, Math.max(0, _curvaFin - performance.now()));
}

// Las curvas de una vista, arrancando cuando su tarjeta ya esta visible.
function _animarCurvas(vista, desde, base) {
  if (!vista) return;
  for (const h of vista.querySelectorAll(".histograma")) {
    const tarjeta = h.closest(".tarjeta");
    const propio = tarjeta && parseFloat(tarjeta.style.getPropertyValue("--entra-retraso"));
    _animarCurva(h, desde, (base || 0) + (Number.isFinite(propio) ? propio : 0));
  }
}

// Cambiar de pestaña: un fundido muy corto de la vista entera, sin escalonar.
function _fundir(vista) {
  if (!vista || _sinAnimacion()) return;
  vista.classList.remove("entra-rapido");
  void vista.offsetWidth;
  vista.classList.add("entra-rapido");
  vista.addEventListener("animationend", () => vista.classList.remove("entra-rapido"), { once: true });
  // Igual que en el escalonado: si la animacion no corre (pestaña en segundo
  // plano), el plazo de seguridad devuelve la vista a la normalidad.
  clearTimeout(_limpiezaFundido);
  _limpiezaFundido = setTimeout(() => vista.classList.remove("entra-rapido"), 400);
}

function _sinAnimacion() {
  return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

// La entrada se lanza al analizar. Si el repintado de los iconos rehace el HTML
// antes de que termine, se retoma donde iba en vez de cortarla o repetirla.
function _animarEntrada() {
  const primera = _primeraPintada;
  _primeraPintada = false;
  if (_sinAnimacion()) return;

  const vista = document.querySelector(".vista:not([hidden])");
  if (!vista) return;

  if (primera) {
    _entrada = { inicio: performance.now() };
  } else if (!_entrada || performance.now() - _entrada.inicio > ENTRADA_TOPE + ENTRADA_MS + 200) {
    return;                                      // ya termino: el repintado va directo
  }
  _animarPiezas(vista, _entrada.inicio);
  // La curva arranca cuando su tarjeta ya ha entrado.
  _animarCurvas(vista, _entrada.inicio, 0);
}

// Catálogo de nombres de objetos (~1,6 MB): solo se descarga cuando la
// bitácora trae una entrega, para no cargarlo en cada análisis.
let _nombresObjetos = null;
function _cargarNombresObjetos() {
  if (typeof OBJETOS !== "undefined" || window.OBJETOS) return Promise.resolve();
  if (_nombresObjetos) return _nombresObjetos;
  _nombresObjetos = new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "objetos.js";
    s.onload = resolve;
    s.onerror = () => {
      _nombresObjetos = null;   // sin catálogo se muestran los IDs
      resolve();
    };
    document.head.appendChild(s);
  });
  return _nombresObjetos;
}

// El mapa de ids es pesado: si aún no estaba cuando se pintó la ficha, se
// carga y se repinta una sola vez. Si ya estaba, no se toca el HTML para no
// cortar la entrada. Los nombres de la entrega se rellenan en su sitio.
function _avisarIds() {
  const idsListos = typeof ICONOS_IDS !== "undefined" || window.ICONOS_IDS;
  if (!idsListos && typeof _cargarIds === "function") {
    _cargarIds().then(() => {
      if (!_actual) return;
      _pintarVistas();
      // vuelve a la vista que el revisor estaba mirando
      const v = $("#vista-" + _vistaActual);
      if (v) v.hidden = false;
    });
  }
  if (_actual && _actual.p.logs.some((l) => l.items && l.items.length)) {
    _cargarNombresObjetos().then(_rellenarNombresObjetos);
  }
}

// Cambia los nombres provisionales de la entrega por los del catálogo sin
// rehacer las vistas: la ficha sigue tal cual y la entrada no se entrecorta.
function _rellenarNombresObjetos() {
  for (const enlace of $$(".entrega-item[data-objeto]")) {
    const nombre = nombreObjeto(Number(enlace.dataset.objeto));
    if (!nombre) continue;
    const texto = enlace.querySelector(".entrega-nombre");
    if (texto) texto.textContent = nombre;
    enlace.title = `${nombre} · ${enlace.dataset.cantidad || ""} ud. · abrir en Wowhead`;
  }
}

// Alto que ocupa el contenido de una tarjeta, sin contar el estiron que le meta
// la rejilla. Los hijos van en flujo normal, asi que sus alturas son naturales.
function _altoNatural(tarjeta) {
  const estilo = getComputedStyle(tarjeta);
  const marco = parseFloat(estilo.paddingTop) + parseFloat(estilo.paddingBottom) +
                parseFloat(estilo.borderTopWidth) + parseFloat(estilo.borderBottomWidth);
  let alto = 0;
  for (const hijo of tarjeta.children) {
    const cs = getComputedStyle(hijo);
    alto += hijo.getBoundingClientRect().height +
            parseFloat(cs.marginTop || 0) + parseFloat(cs.marginBottom || 0);
  }
  return alto + marco;
}

// Alto al que hay que llevar la tarjeta de reputaciones para igualar la de
// habilidades. Lado a lado no vale medir la tarjeta tal cual: si la lista de
// reputaciones crece, estira la fila y la de al lado con ella (medida circular),
// asi que se suma el contenido. Apiladas no hay estiron: manda su alto real.
// Se comparan posiciones con offsetTop (no cambia con las animaciones de
// entrada) en lugar de rects.
function _altoObjetivo(tarjeta, hermana) {
  const apiladas = Math.abs(hermana.offsetTop - tarjeta.offsetTop) > 1;
  return apiladas ? hermana.getBoundingClientRect().height : _altoNatural(hermana);
}

// La tarjeta de reputaciones debe medir siempre lo mismo que la de habilidades.
// Se fija ese alto y la lista, que es flexible, ocupa el resto y scrollea si
// tiene mas filas que sitio.
function _ajustarReps() {
  const tarjeta = document.querySelector(".tarjeta-reps");
  const lista = tarjeta && tarjeta.querySelector(".barra-lista");
  if (!tarjeta || !lista) return;
  tarjeta.style.removeProperty("height");

  const caja = tarjeta.getBoundingClientRect();
  if (!caja.height) return;                        // pestana oculta: se mide al mostrarla
  const hermana = tarjeta.nextElementSibling;      // «Habilidades»
  if (!hermana) return;

  // Al fijar el alto puede aparecer o desaparecer la barra de scroll de la
  // pagina; eso cambia el ancho y el texto se recoloca, asi que la primera
  // medida se queda corta. Se repite hasta que el alto se estabilice.
  let objetivo = Math.max(320, Math.round(_altoObjetivo(tarjeta, hermana)));
  for (let i = 0; i < 4; i++) {
    tarjeta.style.height = objetivo + "px";
    const nuevo = Math.max(320, Math.round(_altoObjetivo(tarjeta, hermana)));
    if (nuevo === objetivo) break;
    objetivo = nuevo;
  }
  tarjeta.style.height = objetivo + "px";
}

// Un clic en un mes amplía esa tarjeta al detalle diario; «Volver a los meses»
// (o Escape) restaura la curva original. El estado vive en el DOM de cada
// tarjeta, así que Perfil y Logros se amplían por separado.
const HIST_SALIDA_MS = 100;
const HIST_ENTRADA_MS = 200;
const HIST_ALTO_MS = 260;

// Cambio meses ↔ días: funde el bloque, sustituye el HTML y lo vuelve a
// fundir mientras la tarjeta ajusta su alto, para que el cambio no aparezca
// de golpe ni empuje lo de abajo. Se hace con temporizadores y estilos en
// línea (no con transiciones CSS) para que el estado final siempre se limpie,
// aunque el navegador tenga las animaciones en pausa.
function _cambiarHist(bloque, html, despues) {
  const tarjeta = bloque.closest(".tarjeta");
  _pararFundido(bloque);

  const aplicar = () => {
    if (!bloque.isConnected) return;
    const altoAntes = tarjeta ? tarjeta.getBoundingClientRect().height : 0;
    bloque.innerHTML = html;
    bloque.style.pointerEvents = "";
    if (despues) despues();

    if (_sinAnimacion()) {
      bloque.style.opacity = "";
      _pararAlto(tarjeta);
      return;
    }
    _fundirHist(bloque, 0, 1, HIST_ENTRADA_MS);
    if (tarjeta) {
      _animarAltoTarjeta(tarjeta, altoAntes, tarjeta.getBoundingClientRect().height);
    }
  };

  if (_sinAnimacion()) {
    aplicar();
    return;
  }
  bloque.style.pointerEvents = "none";
  const actual = Number(getComputedStyle(bloque).opacity);
  _fundirHist(bloque, Number.isFinite(actual) ? actual : 1, 0, HIST_SALIDA_MS, aplicar);
}

// Fundido por temporizador: interpola la opacidad y deja el estilo limpio al
// terminar (o al encadenar el siguiente cambio).
function _fundirHist(bloque, desde, hasta, ms, alTerminar) {
  clearTimeout(bloque._histFade);
  const inicio = performance.now();
  const paso = () => {
    const t = Math.min(1, (performance.now() - inicio) / ms);
    bloque.style.opacity = String(desde + (hasta - desde) * t);
    if (t < 1) {
      bloque._histFade = setTimeout(paso, 16);
      return;
    }
    bloque._histFade = 0;
    if (alTerminar) alTerminar();
    else bloque.style.opacity = "";
  };
  paso();
}

function _pararFundido(bloque) {
  clearTimeout(bloque._histFade);
  bloque._histFade = 0;
}

// La tarjeta crece o encoge con la misma curva que el resto de transiciones.
function _animarAltoTarjeta(tarjeta, antes, despues) {
  clearTimeout(tarjeta._altoTimer);
  tarjeta._altoTimer = 0;
  if (_sinAnimacion() || Math.abs(despues - antes) < 2) {
    _pararAlto(tarjeta);
    return;
  }
  const inicio = performance.now();
  tarjeta.style.overflow = "hidden";
  const paso = () => {
    const t = Math.min(1, (performance.now() - inicio) / HIST_ALTO_MS);
    const suave = 1 - Math.pow(1 - t, 3);
    tarjeta.style.height = (antes + (despues - antes) * suave).toFixed(1) + "px";
    if (t < 1) {
      tarjeta._altoTimer = setTimeout(paso, 16);
      return;
    }
    _pararAlto(tarjeta);
  };
  paso();
}

function _pararAlto(tarjeta) {
  if (!tarjeta) return;
  clearTimeout(tarjeta._altoTimer);
  tarjeta._altoTimer = 0;
  tarjeta.style.height = "";
  tarjeta.style.overflow = "";
}

function _conectarHistogramas(p) {
  $$(".hist-bloque").forEach((bloque) => {
    bloque.addEventListener("click", (e) => {
      const volver = e.target.closest(".hist-volver");
      if (volver) {
        _volverAMeses(bloque, p, volver.dataset.mes);
        return;
      }
      const ver = e.target.closest(".hist-ver-tabla");
      if (ver) {
        _verEnTabla(ver.dataset.fecha);
        return;
      }
      const cerrar = e.target.closest(".hist-dia-cerrar");
      if (cerrar) {
        _ocultarDia(bloque);
        return;
      }
      const dia = e.target.closest(".col[data-dia]");
      if (dia && bloque.contains(dia)) {
        _alternarDia(bloque, p, dia.dataset.mes, Number(dia.dataset.dia));
        return;
      }
      const col = e.target.closest(".col[data-mes]");
      if (!col || !bloque.contains(col)) return;
      const enLogros = !!bloque.closest("#vista-logros");
      _cambiarHist(bloque, histDias(p, col.dataset.mes, enLogros), () => {
        _animarCurva(bloque.querySelector(".histograma"), performance.now(), 0);
        const atras = bloque.querySelector(".hist-volver");
        if (atras) atras.focus({ preventScroll: true });
        const titulo = bloque.querySelector(".hist-titulo");
        const cuenta = bloque.querySelector(".hist-cuenta");
        if (titulo && cuenta) _anunciarHist(`${titulo.textContent}, ${cuenta.textContent}`);
      });
    });
    bloque.addEventListener("keydown", (e) => {
      // Flechas dentro del detalle diario: saltan de un día con logros al
      // siguiente sin tabular por todos; Enter abre el que tenga el foco.
      const dias = [...bloque.querySelectorAll(".col[data-dia]")];
      const i = dias.indexOf(document.activeElement);
      if (i !== -1) {
        let destino = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          destino = dias[Math.min(dias.length - 1, i + 1)];
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          destino = dias[Math.max(0, i - 1)];
        } else if (e.key === "Home") {
          destino = dias[0];
        } else if (e.key === "End") {
          destino = dias[dias.length - 1];
        }
        if (destino) {
          e.preventDefault();
          destino.focus();
          return;
        }
      }
      if (e.key !== "Escape") return;
      const panel = bloque.querySelector(".hist-dia-detalle");
      if (panel && !panel.hidden) {
        _ocultarDia(bloque);
        return;
      }
      const volver = bloque.querySelector(".hist-volver");
      if (volver) _volverAMeses(bloque, p, volver.dataset.mes);
    });
  });
}

// Abre la lista de logros de un día; si ya estaba abierta, la cierra.
function _alternarDia(bloque, p, mes, dia) {
  const panel = bloque.querySelector(".hist-dia-detalle");
  if (!panel) return;
  if (!panel.hidden && Number(panel.dataset.dia) === dia) {
    _ocultarDia(bloque);
    return;
  }
  const tarjeta = bloque.closest(".tarjeta");
  const altoAntes = tarjeta ? tarjeta.getBoundingClientRect().height : 0;
  panel.outerHTML = _panelDia(p, mes, dia, !!bloque.closest("#vista-logros"));
  bloque.querySelectorAll(".col[data-dia]").forEach((b) => {
    const sel = Number(b.dataset.dia) === dia;
    b.classList.toggle("dia-sel", sel);
    b.setAttribute("aria-pressed", sel ? "true" : "false");
  });
  _marcarEje(bloque, dia);
  const titulo = bloque.querySelector(".hist-dia-titulo");
  const cuenta = bloque.querySelector(".hist-dia-cuenta");
  if (titulo && cuenta) _anunciarHist(`${titulo.textContent}, ${cuenta.textContent}`);
  if (tarjeta) {
    _animarAltoTarjeta(tarjeta, altoAntes, tarjeta.getBoundingClientRect().height);
  }
}

// Oculta la lista y devuelve el foco a la barra del día que estaba abierto.
function _ocultarDia(bloque) {
  const panel = bloque.querySelector(".hist-dia-detalle");
  if (!panel || panel.hidden) return;
  const dia = panel.dataset.dia;
  const tarjeta = bloque.closest(".tarjeta");
  const altoAntes = tarjeta ? tarjeta.getBoundingClientRect().height : 0;
  panel.hidden = true;
  bloque.querySelectorAll(".col[data-dia]").forEach((b) => {
    b.classList.remove("dia-sel");
    b.setAttribute("aria-pressed", "false");
  });
  _marcarEje(bloque, -1);
  _anunciarHist("Logros del día ocultos");
  if (tarjeta) {
    _animarAltoTarjeta(tarjeta, altoAntes, tarjeta.getBoundingClientRect().height);
  }
  const boton = bloque.querySelector(`.col[data-dia="${dia}"]`);
  if (boton) boton.focus({ preventScroll: true });
}

// Devuelve las cifras del eje a su sitio y deja el día activo en naranja.
function _marcarEje(bloque, dia) {
  bloque.querySelectorAll(".col[data-dia]").forEach((b) => {
    const span = b.querySelector("span");
    if (!span) return;
    const activo = Number(b.dataset.dia) === dia;
    span.textContent = activo ? b.dataset.dia : (b.dataset.marca || "");
    span.classList.toggle("dia-eje", activo);
  });
}

// Lleva la fecha del día abierto al buscador de la tabla y baja hasta ella.
function _verEnTabla(fecha) {
  const buscar = $("#buscar-logros");
  const vista = $("#vista-logros");
  if (!buscar || !vista) return;
  _filtro.logros = fecha;
  _filtro.raid = "";
  buscar.value = fecha;
  $$("#filtros-logros .filtro").forEach((b) => {
    b.classList.toggle("activo", b.dataset.f === "");
  });
  buscar.dispatchEvent(new Event("input", { bubbles: true }));
  const cuenta = $("#cuenta-logros");
  _anunciarHist(`Tabla filtrada por ${fecha}: ${cuenta ? cuenta.textContent : ""}`);
  const tabla = vista.querySelector(".tabla-wrap");
  if (tabla) {
    tabla.scrollIntoView({
      behavior: _sinAnimacion() ? "auto" : "smooth",
      block: "start",
    });
  }
  buscar.focus({ preventScroll: true });
}

// Aviso para lectores de pantalla: el panel del día se sustituye entero, así
// que el anuncio vive fuera y se actualiza después de cada cambio.
function _anunciarHist(texto) {
  const vivo = $("#hist-vivo");
  if (vivo) vivo.textContent = texto;
}

function _volverAMeses(bloque, p, mes) {
  _cambiarHist(bloque, histMeses(p), () => {
    _animarCurva(bloque.querySelector(".histograma"), performance.now(), 0);
    const col = bloque.querySelector(`.col[data-mes="${mes}"]`);
    if (col) col.focus({ preventScroll: true });
    _anunciarHist("Vuelta a la curva de logros por mes");
  });
}

function _conectarBuscadores(p, r) {
  // buscador de logros
  const bl = $("#buscar-logros");
  if (bl) {
    bl.value = _filtro.logros;
    const aplicar = () => {
      const q = plano(_filtro.logros.trim());
      // Solo numeros -> ID y tambien nombre (por «Nivel 10»). Con guion o
      // barra -> fecha. Cualquier otra cosa -> nombre. Asi un «8» no arrastra
      // todas las fechas que lleven un 8.
      const soloNumeros = /^\d+$/.test(q);
      const pareceFecha = /[-/]/.test(q) && /\d/.test(q);
      let n = 0;
      $$("#tabla-logros tr").forEach((tr) => {
        const okTexto = !q ||
          (soloNumeros
            ? String(tr.dataset.id).includes(q) || tr.dataset.busca.includes(q)
            : pareceFecha
              ? (tr.dataset.fecha || "").includes(q)
              : tr.dataset.busca.includes(q));
        const okRaid = !_filtro.raid || (tr.dataset.filtros || "").split(" ").includes(_filtro.raid);
        const ok = okTexto && okRaid;
        tr.hidden = !ok;
        if (ok) n++;
      });
      $("#cuenta-logros").textContent = `${n} de ${p.logros.size} logros`;
    };
    bl.addEventListener("input", () => { _filtro.logros = bl.value; aplicar(); });

    // Filtros de raid y mazmorra: Todos, ICC, ToC, Ulduar, Halion, Mazmorra y PvP.
    $$("#filtros-logros .filtro").forEach((b) => {
      b.addEventListener("click", () => {
        $$("#filtros-logros .filtro").forEach((x) => x.classList.toggle("activo", x === b));
        _filtro.raid = b.dataset.f;
        aplicar();
      });
    });

    // Orden de la tabla: fecha por defecto; ID o Fecha al pulsar la cabecera.
    $$("#vista-logros th[data-orden]").forEach((th) => {
      th.addEventListener("click", () => {
        const campo = th.dataset.orden;
        if (_ordenLogros.campo === campo) _ordenLogros.dir *= -1;
        else { _ordenLogros.campo = campo; _ordenLogros.dir = 1; }
        _ordenarLogros();
      });
    });
    _ordenarLogros();
    aplicar();
  }

  // buscador y filtros de objetos
  const bo = $("#buscar-objetos");
  if (bo) {
    bo.value = _filtro.objetos;
    const nums = numeros(p, r);
    const aplicar = () => {
      const q = _filtro.objetos.trim().toLowerCase();
      const f = _filtro.tipoObjeto;
      let n = 0;
      $$("#tabla-objetos tr").forEach((tr) => {
        const okTexto = !q || tr.dataset.busca.includes(q);
        const okFiltro = !f || (tr.dataset.filtros || "").split(" ").includes(f);
        const ok = okTexto && okFiltro;
        tr.hidden = !ok;
        if (ok) n++;
      });
      // La vista de equipo obeyece el mismo buscador y el mismo filtro.
      const cont = $("#vista-equipo-objetos");
      let resumen = null;
      if (cont) {
        resumen = renderEquipo(p, nums, q, f);
        cont.innerHTML = resumen.html;
      }
      const cuenta = $("#cuenta-objetos");
      if (cuenta) {
        cuenta.textContent = _filtro.modoObjetos === "equipo"
          ? `${resumen ? resumen.conCasilla : 0} objetos en ${resumen ? resumen.casillas : 0} casillas`
            + (resumen && resumen.restos ? ` · ${resumen.restos} sin equipar` : "")
          : `${n} de ${p.objetos.length} objetos`;
      }
    };
    bo.addEventListener("input", () => { _filtro.objetos = bo.value; aplicar(); });
    $$("#filtros-objetos .filtro").forEach((b) => {
      b.classList.toggle("activo", b.dataset.f === _filtro.tipoObjeto);
      b.addEventListener("click", () => {
        $$("#filtros-objetos .filtro").forEach((x) => x.classList.toggle("activo", x === b));
        _filtro.tipoObjeto = b.dataset.f;
        aplicar();
      });
    });

    // Vista de la tabla: lista o equipo.
    const aplicarModo = () => {
      const equipo = _filtro.modoObjetos === "equipo";
      const vl = $("#vista-lista-objetos");
      const ve = $("#vista-equipo-objetos");
      if (vl) vl.hidden = equipo;
      if (ve) ve.hidden = !equipo;
      $$("#modos-objetos .filtro").forEach((b) => {
        b.classList.toggle("activo", b.dataset.modo === _filtro.modoObjetos);
      });
      aplicar();
    };
    $$("#modos-objetos .filtro").forEach((b) => {
      b.addEventListener("click", () => {
        _filtro.modoObjetos = b.dataset.modo;
        aplicarModo();
      });
    });

    // Orden por ilvl: el primer clic pone primero lo más alto.
    $$("#vista-objetos th[data-orden]").forEach((th) => {
      th.addEventListener("click", () => {
        if (_ordenObjetos.campo === "ilvl") _ordenObjetos.dir *= -1;
        else { _ordenObjetos.campo = "ilvl"; _ordenObjetos.dir = -1; }
        _ordenarObjetos();
      });
    });
    _ordenarObjetos();
    aplicarModo();
  }
}

function _conectarCopiar(p, r) {
  const copiar = $("#copiar");
  if (copiar) {
    copiar.addEventListener("click", async () => {
      await copiarTexto(informeTexto(p, r));
      copiar.textContent = "Copiado";
      setTimeout(() => { if (copiar.isConnected) copiar.textContent = "Copiar informe"; }, 1600);
    });
  }

  // Acciones de copiado de la ficha: fila de Excel, los tres mensajes del foro
  // y los datos pulsables (PJ remoto y servidor).
  const avisarCopia = (boton) => {
    for (const b of $$(".copiar-excel, .copiar-mensaje, .copiar-aceptado, .copiar-rechazado, .dato-copiar")) {
      clearTimeout(b._aviso);
      b.classList.remove("copiado");
    }
    boton.classList.add("copiado");
    boton._aviso = setTimeout(() => {
      if (boton.isConnected) boton.classList.remove("copiado");
    }, 1800);
  };

  for (const dato of $$(".dato-copiar")) {
    dato.addEventListener("click", async () => {
      const valor = dato.dataset.copiar || "";
      if (!valor) return;
      await copiarTexto(valor);
      avisarCopia(dato);
    });
  }

  // Plantillas de la ficha. Se resuelve el texto segun el data-plantilla del
  // boton para que cada accion copie siempre su propio contenido.
  const plantillas = {
    excel: () => filaExcel(p),
    mensaje: () => mensajeReclamacion(p),
    aceptado: () => mensajeAceptado(p),
    rechazado: () => mensajeRechazado(p),
  };
  for (const boton of $$(".plantillas-botones button[data-plantilla]")) {
    boton.addEventListener("click", async () => {
      const generar = plantillas[boton.dataset.plantilla];
      if (!generar) return;
      await copiarTexto(generar());
      avisarCopia(boton);
    });
  }

  const otra = $("#otra");
  if (otra) {
    otra.addEventListener("click", () => {
      $("#texto").value = "";
      $("#salida").hidden = true;
      $("#estado").textContent = "";
      $("#resultado").innerHTML = "";
      _actual = null;
      _coincidencias = [];
      _registro = { estado: "inicial", guardado: null, fechas: 0 };
      _yaMostrado = false;
      _ocultarArmeria();
      _reparto(false);
      document.title = TITULO_BASE;
      $("#texto").focus();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }
}

// Espera a que el navegador pinte el reparto inicial de la rejilla antes de
// cambiarlo: si el perfil llega de la extensión antes de la primera pintura,
// la transición de anchura no tendría punto de partida. El plazo evita
// quedarse esperando en una pestaña en segundo plano.
function _esperarPintura() {
  return new Promise((resolve) => {
    let hecho = false;
    const fin = () => { if (!hecho) { hecho = true; resolve(); } };
    requestAnimationFrame(() => requestAnimationFrame(fin));
    setTimeout(fin, 120);
  });
}

let _analisisSeq = 0;

async function analizarEntrada() {
  const texto = $("#texto").value;
  const estado = $("#estado");
  const seq = ++_analisisSeq;
  estado.className = "estado";

  if (!texto.trim()) {
    estado.textContent = "Pega primero el contenido de la página.";
    estado.classList.add("error");
    return;
  }

  // Hasta que el nuevo perfil se pinte no debe quedar el enlace del anterior.
  _ocultarArmeria();

  let perfil, resultado;
  try {
    perfil = parsear(texto);
    if (!perfil.logros.size) {
      $("#resultado").innerHTML = `<div class="aviso">
        No se encontró la tabla de logros. Asegúrate de copiar la página completa
        (Ctrl + A) desde la ficha de la migración, no solo una parte.
      </div>`;
      $("#salida").hidden = false;
      estado.textContent = "Formato no reconocido.";
      estado.classList.add("error");
      return;
    }
    resultado = analizar(perfil);
    // La ficha se pinta una sola vez, ya con los iconos: así la entrada no se
    // corta si el mapa de iconos termina de cargar a mitad de la animación.
    if (typeof _cargarIds === "function") {
      estado.textContent = "Preparando iconos…";
      await _cargarIds();
    }
    // Da tiempo a pintar el reparto inicial (ficha ancha) antes de estrecharla.
    if (!_yaMostrado) await _esperarPintura();
  } catch (e) {
    estado.textContent = "Error al analizar: " + e.message;
    estado.classList.add("error");
    return;
  }
  if (seq !== _analisisSeq) return;   // otro análisis más reciente manda

  estado.textContent = `${perfil.logros.size} logros · ${perfil.objetos.length} objetos · ` +
                       `${perfil.reps.length} reputaciones`;
  pintar(perfil, resultado);
}

$("#analizar").addEventListener("click", analizarEntrada);

// La extension NaerUtils (NaerZone) abre esta pagina en otra pestaña y le manda
// la ficha ya copiada, para no tener que pegarla a mano. Solo se acepta desde
// NaerZone y desde local (para probar); despues se analiza igual que si se
// hubiera pegado a mano.
const origenNaerzone = /^https?:\/\/([a-z0-9-]+\.)*naerzone\.com$/i;
const origenLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;
window.addEventListener("message", (evento) => {
  const origen = String(evento.origin);
  const permitido = origenNaerzone.test(origen) || origenLocal.test(origen) ||
                    origen === "null";   // archivo abierto con file://
  const datos = evento.data;
  if (!permitido || !datos || datos.tipo !== "migracionsentinel:analizar" ||
      typeof datos.texto !== "string") return;

  $("#texto").value = datos.texto;
  analizarEntrada();
  // Acuse para que la extension deje de reenviar y pueda avisar de que fue bien.
  if (evento.source) {
    try {
      evento.source.postMessage({ tipo: "migracionsentinel:recibido" },
                                origen === "null" ? "*" : origen);
    } catch (e) { /* la pestaña de origen ya no existe */ }
  }
});
$("#ejemplo").addEventListener("click", async () => {
  const estado = $("#estado");
  _analisisSeq++;                 // cancela un análisis que aún esté esperando
  try {
    const r = await fetch("ejemplo.txt");
    if (!r.ok) throw new Error("no disponible");
    $("#texto").value = await r.text();
    estado.className = "estado";
    estado.textContent = "Ejemplo cargado. Pulsa «Analizar personaje».";
  } catch (e) {
    estado.className = "estado error";
    estado.textContent = "El ejemplo solo está disponible con la web servida (no con file://).";
  }
});
$("#limpiar").addEventListener("click", () => {
  _analisisSeq++;                 // cancela un análisis que aún esté esperando
  $("#texto").value = "";
  $("#salida").hidden = true;
  $("#resultado").innerHTML = "";
  _actual = null;
  _coincidencias = [];
  _registro = { estado: "inicial", guardado: null, fechas: 0 };
  _yaMostrado = false;
  $("#estado").textContent = "";
  _ocultarArmeria();
  _reparto(false);
  document.title = TITULO_BASE;
  $("#texto").focus();
});
$("#alternar-texto").addEventListener("click", () => {
  const expandido = $(".rejilla").classList.toggle("expandido");
  $("#alternar-texto").textContent = expandido ? "Contraer" : "Ampliar";
  _ajustarReps();
});
let _temporizadorReps = 0;
window.addEventListener("resize", () => {
  clearTimeout(_temporizadorReps);
  _temporizadorReps = setTimeout(_ajustarReps, 120);
});
$("#texto").addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") analizarEntrada();
});

// La ficha se pinta una sola vez, así que el mapa de iconos se adelanta en
// segundo plano. Se espera a que termine la entrada del título (~1,2 s) y a
// que el navegador esté libre, para no competir con la animación ni con el
// tecleo.
if (typeof _cargarIds === "function") {
  const adelantar = () => _cargarIds();
  window.setTimeout(() => {
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(adelantar, { timeout: 2000 });
    } else {
      adelantar();
    }
  }, 1600);
}
