"use strict";

// Importa fichas antiguas guardadas como JSON al registro de migraciones.
//
//   vercel env run -- node scripts/importar_perfiles.js "C:\ruta\a\perfiles"
//   vercel env run -- node scripts/importar_perfiles.js "C:\ruta\a\perfiles" --aplicar
//
// Sin --aplicar solo lee los archivos y muestra el resumen (no toca la base).
// Con --aplicar inserta las fichas nuevas; las que ya existen por su huella se
// omiten, igual que hace POST /api/migraciones.
//
// Se extraen solo los seis datos del registro:
//   personaje.nombreServidor  -> nombre interno
//   personaje.nombreRemoto    -> nombre externo
//   personaje.clase           -> clase (normalizada a su forma canónica)
//   logro 6                   -> fecha del Nivel 10
//   logro 13                  -> fecha del Nivel 80
//   logro 891                 -> fecha de ¡Arre!
//
// Las fechas de los JSON vienen como DD-MM-YYYY. Un «Ver Logro» (ficha sin
// fecha) se guarda como NULL.

const fs = require("fs");
const path = require("path");
const { neon } = require("@neondatabase/serverless");
const { normalizar, huella } = require("../api/migraciones.js");

const TAMANO_LOTE = 200;

// Formas canónicas que usa la web. Sirve para que «PALADIN» y «Paladín»
// compartan huella y se detecten como la misma clase.
const CLASES = {
  "paladin": "Paladín",
  "guerrero": "Guerrero", "warrior": "Guerrero",
  "cazador": "Cazador", "hunter": "Cazador",
  "picaro": "Pícaro", "rogue": "Pícaro",
  "sacerdote": "Sacerdote", "priest": "Sacerdote",
  "caballero de la muerte": "Caballero de la Muerte", "death knight": "Caballero de la Muerte",
  "chaman": "Chamán", "shaman": "Chamán",
  "mago": "Mago", "mage": "Mago",
  "brujo": "Brujo", "warlock": "Brujo",
  "druida": "Druida", "druid": "Druida",
};

function claseCanonica(valor) {
  const original = String(valor == null ? "" : valor).replace(/\s+/g, " ").trim();
  const clave = original.toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").trim();
  return CLASES[clave] || original;
}

// DD-MM-YYYY o YYYY-MM-DD; cualquier otro texto («Ver Logro») es NULL.
function fechaDe(logros, id) {
  const logro = logros.find((l) => l && String(l.id) === String(id));
  if (!logro) return null;
  const s = String(logro.fecha == null ? "" : logro.fecha).trim();
  let m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return s;
  return null;
}

function extraer(j) {
  const p = (j && j.personaje) || {};
  const logros = Array.isArray(j && j.logros) ? j.logros : [];
  return {
    nombreInterno: p.nombreServidor,
    nombreExterno: p.nombreRemoto,
    clase: claseCanonica(p.clase),
    fechaNivel10: fechaDe(logros, 6),
    fechaNivel80: fechaDe(logros, 13),
    fechaLogro891: fechaDe(logros, 891),
  };
}

function archivosJson(dir) {
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.toLowerCase().endsWith(".json"))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b, "es"));
}

async function main() {
  const args = process.argv.slice(2);
  const aplicar = args.includes("--aplicar");
  const dir = args.find((a) => !a.startsWith("--"));

  if (!dir) {
    console.error("Uso: node scripts/importar_perfiles.js <carpeta> [--aplicar]");
    process.exitCode = 1;
    return;
  }
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    console.error("No es una carpeta válida: " + dir);
    process.exitCode = 1;
    return;
  }
  if (typeof normalizar !== "function" || typeof huella !== "function") {
    console.error("La API no exporta normalizar/huella; revisa api/migraciones.js.");
    process.exitCode = 1;
    return;
  }

  const archivos = archivosJson(dir);
  const unicos = new Map();
  const repetidos = [];
  const errores = [];
  const sinFechas = [];
  let clasesCambiadas = 0;

  for (const archivo of archivos) {
    let j;
    try {
      j = JSON.parse(fs.readFileSync(path.join(dir, archivo), "utf8"));
    } catch (e) {
      errores.push(`${archivo}: JSON ilegible (${e.message})`);
      continue;
    }

    const bruto = extraer(j);
    const claseOriginal = String((j.personaje && j.personaje.clase) || "").trim();
    if (bruto.clase !== claseOriginal) clasesCambiadas++;

    let datos;
    try {
      datos = normalizar(bruto);
    } catch (e) {
      errores.push(`${archivo}: ${e.message}`);
      continue;
    }

    if (!datos.fechaNivel10 && !datos.fechaNivel80 && !datos.fechaLogro891) {
      sinFechas.push(archivo);
    }

    const h = huella(datos);
    if (unicos.has(h)) {
      repetidos.push({ archivo, yaEn: unicos.get(h).archivo });
      continue;
    }
    unicos.set(h, { archivo, datos, huella: h });
  }

  const fichas = [...unicos.values()];
  console.log("Carpeta:", dir);
  console.log("Archivos JSON:", archivos.length);
  console.log("Fichas válidas:", fichas.length);
  console.log("Duplicadas dentro de la carpeta:", repetidos.length);
  console.log("Errores de lectura/validación:", errores.length);
  console.log("Fichas sin ninguna de las tres fechas:", sinFechas.length);
  console.log("Clases normalizadas (mayúsculas/sin tilde):", clasesCambiadas);

  for (const r of repetidos.slice(0, 10)) {
    console.log(`  repetida: ${r.archivo} = ${r.yaEn}`);
  }
  for (const e of errores.slice(0, 10)) {
    console.log("  error: " + e);
  }
  if (errores.length > 10) console.log(`  … y ${errores.length - 10} error(es) más`);
  if (sinFechas.length) {
    console.log("  sin fechas (se guardan igual, con NULL): " + sinFechas.slice(0, 5).join(" | "));
  }

  if (!aplicar) {
    console.log("\nSimulación: no se ha escrito nada. Añade --aplicar para importar.");
    return;
  }

  if (!process.env.DATABASE_URL) {
    console.error("\nFalta DATABASE_URL. Ejecuta el script con `vercel env run -- node ...`.");
    process.exitCode = 1;
    return;
  }

  const sql = neon(process.env.DATABASE_URL);
  let insertadas = 0;

  try {
    for (let i = 0; i < fichas.length; i += TAMANO_LOTE) {
      const lote = fichas.slice(i, i + TAMANO_LOTE);
      const valores = [];
      const marcas = lote.map((f, n) => {
        const b = n * 7;
        valores.push(
          f.huella,
          f.datos.nombreInterno,
          f.datos.nombreExterno,
          f.datos.clase,
          f.datos.fechaNivel10,
          f.datos.fechaNivel80,
          f.datos.fechaLogro891,
        );
        return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7})`;
      });

      const res = await sql.query(
        "INSERT INTO migraciones " +
        "(huella, nombre_interno, nombre_externo, clase, fecha_nivel_10, fecha_nivel_80, fecha_logro_891) " +
        "VALUES " + marcas.join(", ") + " " +
        "ON CONFLICT (huella) DO NOTHING RETURNING id",
        valores,
      );
      insertadas += res.length;
      process.stdout.write(`\rInsertadas ${insertadas}/${fichas.length}`);
    }
    process.stdout.write("\n");
  } catch (e) {
    console.error("\nError al insertar:", e.message || e);
    if (String(e.message || "").includes("does not exist")) {
      console.error("Crea antes la tabla con: vercel env run -- node scripts/crear_tabla_migraciones.js");
    }
    process.exitCode = 1;
    return;
  }

  const total = await sql`SELECT count(*)::int AS n FROM migraciones`;
  console.log(`Importadas: ${insertadas}`);
  console.log(`Ya existían: ${fichas.length - insertadas}`);
  console.log(`Total en la tabla: ${total[0].n}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
