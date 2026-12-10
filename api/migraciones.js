"use strict";

// Registro de migraciones analizadas y búsqueda de posibles duplicados.
//
// Se guardan solo los seis datos que identifican la ficha:
//   nombre interno, nombre externo, clase y las fechas de los logros
//   Nivel 10 (6), Nivel 80 (13) y ¡Arre! (891).
//
// La huella incluye los seis campos: si se vuelve a analizar exactamente la
// misma ficha no se inserta otra fila. Un personaje renombrado tendrá otra
// huella, pero la búsqueda de duplicados lo delata por la clase y las tres
// fechas de logro.

const crypto = require("crypto");
const { neon } = require("@neondatabase/serverless");

const MAX_NOMBRE = 64;
const MAX_CLASE = 40;
const MAX_CUERPO = 16 * 1024;
const LIMITE_DUPLICADOS = 20;

// La web principal vive en Vercel y el respaldo en GitHub Pages; ambos orígenes
// pueden registrar fichas. Las peticiones sin Origin (curl, pruebas) pasan.
const ORIGENES = new Set([
  "https://migrationsentinel.vercel.app",
  "https://migration-sentinel.vercel.app",
  "https://kevinmoth.github.io",
]);

// Límite best-effort por IP. En serverless cada instancia tiene su propia
// memoria, así que no sustituye a un rate limit de plataforma, pero evita
// ráfagas evidentes desde un mismo visitante.
const VENTANA_MS = 60 * 1000;
const MAX_PETICIONES = 30;
const _peticiones = new Map();

let _sql = null;
function base() {
  if (!_sql) {
    if (!process.env.DATABASE_URL) throw new Error("Falta DATABASE_URL.");
    _sql = neon(process.env.DATABASE_URL);
  }
  return _sql;
}

function texto(valor, maximo) {
  if (typeof valor !== "string") return "";
  return valor.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, maximo);
}

// Devuelve null si no hay fecha, undefined si el valor no es una fecha válida.
function fecha(valor) {
  if (valor === undefined || valor === null || valor === "") return null;
  if (typeof valor !== "string") return undefined;
  const s = valor.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return undefined;
  const d = new Date(s + "T00:00:00Z");
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) return undefined;
  return s;
}

function normalizar(cuerpo) {
  const nombreInterno = texto(cuerpo.nombreInterno, MAX_NOMBRE);
  if (!nombreInterno) throw new Error("Falta el nombre interno.");

  const datos = {
    nombreInterno,
    nombreExterno: texto(cuerpo.nombreExterno, MAX_NOMBRE),
    clase: texto(cuerpo.clase, MAX_CLASE),
    fechaNivel10: fecha(cuerpo.fechaNivel10),
    fechaNivel80: fecha(cuerpo.fechaNivel80),
    fechaLogro891: fecha(cuerpo.fechaLogro891),
  };

  for (const [campo, valor] of [
    ["fechaNivel10", datos.fechaNivel10],
    ["fechaNivel80", datos.fechaNivel80],
    ["fechaLogro891", datos.fechaLogro891],
  ]) {
    if (valor === undefined) throw new Error("Fecha inválida en " + campo + ".");
  }
  return datos;
}

function huella(d) {
  const clave = [
    d.nombreInterno.toLocaleLowerCase("es"),
    d.nombreExterno.toLocaleLowerCase("es"),
    d.clase.toLocaleLowerCase("es"),
    d.fechaNivel10 || "",
    d.fechaNivel80 || "",
    d.fechaLogro891 || "",
  ];
  return crypto.createHash("sha256").update(clave.join("\u0000")).digest("hex");
}

function soloFecha(valor) {
  if (!valor) return null;
  if (valor instanceof Date) return valor.toISOString().slice(0, 10);
  return String(valor).slice(0, 10);
}

function aDuplicado(fila, datos) {
  const f10 = soloFecha(fila.fecha_nivel_10);
  const f80 = soloFecha(fila.fecha_nivel_80);
  const f891 = soloFecha(fila.fecha_logro_891);
  const fechas = [];
  if (datos.fechaNivel10 && f10 === datos.fechaNivel10) fechas.push("nivel10");
  if (datos.fechaNivel80 && f80 === datos.fechaNivel80) fechas.push("nivel80");
  if (datos.fechaLogro891 && f891 === datos.fechaLogro891) fechas.push("logro891");

  return {
    id: Number(fila.id),
    nombreInterno: fila.nombre_interno,
    nombreExterno: fila.nombre_externo,
    clase: fila.clase,
    fechaNivel10: f10,
    fechaNivel80: f80,
    fechaLogro891: f891,
    creadoEn: fila.creado_en,
    coincidencias: fechas.length,
    fechasCoincidentes: fechas,
  };
}

function ipDe(req) {
  const reenviada = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return reenviada || (req.socket && req.socket.remoteAddress) || "desconocida";
}

function permitido(ip) {
  const ahora = Date.now();
  const previas = (_peticiones.get(ip) || []).filter((t) => ahora - t < VENTANA_MS);
  if (previas.length >= MAX_PETICIONES) {
    _peticiones.set(ip, previas);
    return false;
  }
  previas.push(ahora);
  _peticiones.set(ip, previas);
  if (_peticiones.size > 1000) {
    for (const [clave, marcas] of _peticiones) {
      if (!marcas.some((t) => ahora - t < VENTANA_MS)) _peticiones.delete(clave);
    }
  }
  return true;
}

function aplicarCors(req, res) {
  const origen = req.headers.origin;
  if (!origen) return true;
  if (!ORIGENES.has(origen)) return false;
  res.setHeader("Access-Control-Allow-Origin", origen);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Max-Age", "86400");
  return true;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (!aplicarCors(req, res)) {
    return res.status(403).json({ ok: false, error: "Origen no permitido." });
  }
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    return res.status(405).json({ ok: false, error: "Método no permitido." });
  }

  if (!permitido(ipDe(req))) {
    res.setHeader("Retry-After", "60");
    return res.status(429).json({ ok: false, error: "Demasiadas peticiones. Inténtalo en un minuto." });
  }

  let cuerpo = req.body;
  if (typeof cuerpo === "string") {
    if (cuerpo.length > MAX_CUERPO) {
      return res.status(413).json({ ok: false, error: "La ficha enviada es demasiado grande." });
    }
    try {
      cuerpo = JSON.parse(cuerpo);
    } catch (e) {
      return res.status(400).json({ ok: false, error: "El cuerpo no es JSON válido." });
    }
  }
  if (!cuerpo || typeof cuerpo !== "object" || Array.isArray(cuerpo)) {
    return res.status(400).json({ ok: false, error: "Faltan los datos de la migración." });
  }
  if (JSON.stringify(cuerpo).length > MAX_CUERPO) {
    return res.status(413).json({ ok: false, error: "La ficha enviada es demasiado grande." });
  }

  let datos;
  try {
    datos = normalizar(cuerpo);
  } catch (e) {
    return res.status(400).json({ ok: false, error: e.message });
  }

  const h = huella(datos);

  try {
    const sql = base();

    const insertados = await sql`
      INSERT INTO migraciones
        (huella, nombre_interno, nombre_externo, clase,
         fecha_nivel_10, fecha_nivel_80, fecha_logro_891)
      VALUES
        (${h}, ${datos.nombreInterno}, ${datos.nombreExterno}, ${datos.clase},
         ${datos.fechaNivel10}, ${datos.fechaNivel80}, ${datos.fechaLogro891})
      ON CONFLICT (huella) DO NOTHING
      RETURNING id
    `;

    const filas = await sql`
      SELECT id, nombre_interno, nombre_externo, clase,
             fecha_nivel_10, fecha_nivel_80, fecha_logro_891, creado_en,
             (
               CASE WHEN fecha_nivel_10 IS NOT NULL AND fecha_nivel_10 = ${datos.fechaNivel10} THEN 1 ELSE 0 END +
               CASE WHEN fecha_nivel_80 IS NOT NULL AND fecha_nivel_80 = ${datos.fechaNivel80} THEN 1 ELSE 0 END +
               CASE WHEN fecha_logro_891 IS NOT NULL AND fecha_logro_891 = ${datos.fechaLogro891} THEN 1 ELSE 0 END
             ) AS coincidencias
      FROM migraciones
      WHERE huella <> ${h}
        AND ${datos.clase} <> ''
        AND lower(clase) = lower(${datos.clase})
        AND (
          CASE WHEN fecha_nivel_10 IS NOT NULL AND fecha_nivel_10 = ${datos.fechaNivel10} THEN 1 ELSE 0 END +
          CASE WHEN fecha_nivel_80 IS NOT NULL AND fecha_nivel_80 = ${datos.fechaNivel80} THEN 1 ELSE 0 END +
          CASE WHEN fecha_logro_891 IS NOT NULL AND fecha_logro_891 = ${datos.fechaLogro891} THEN 1 ELSE 0 END
        ) = 3
      ORDER BY coincidencias DESC, creado_en ASC
      LIMIT ${LIMITE_DUPLICADOS}
    `;

    return res.status(200).json({
      ok: true,
      guardado: insertados.length > 0,
      duplicados: filas.map((fila) => aDuplicado(fila, datos)),
    });
  } catch (e) {
    console.error("migraciones:", e);
    return res.status(500).json({ ok: false, error: "No se pudo registrar la migración." });
  }
};

// La importación masiva reutiliza exactamente la misma normalización y huella
// que la API, para que una ficha importada no se duplique al analizarla luego.
module.exports.normalizar = normalizar;
module.exports.huella = huella;
