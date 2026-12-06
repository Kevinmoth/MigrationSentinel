/* Prueba del importador de fichas antiguas.
 *
 *   node pruebas/prueba_importacion.js
 *
 * Monta una carpeta temporal con tres JSON de ejemplo y ejecuta el script en
 * modo simulación. Comprueba la extracción de los seis campos, la conversión
 * de fechas, la normalización de clases y la deduplicación por huella.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

let fallos = 0;
function comprobar(ok, mensaje) {
  if (!ok) {
    fallos++;
    console.error("FALLA: " + mensaje);
  }
}

function ficha(nombre, externo, clase, f6, f13, f891) {
  return {
    personaje: { nombreServidor: nombre, nombreRemoto: externo, clase },
    logros: [
      { id: "6", fecha: f6 },
      { id: "13", fecha: f13 },
      { id: "891", fecha: f891 },
    ],
  };
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "migraciones-prueba-"));
try {
  fs.writeFileSync(path.join(dir, "uno.json"),
    JSON.stringify(ficha("Uno", "Externo", "PALADIN", "01-02-2020", "03-04-2020", "02-03-2020")));
  fs.writeFileSync(path.join(dir, "dos.json"),
    JSON.stringify(ficha("Uno", "Externo", "Paladín", "01-02-2020", "03-04-2020", "02-03-2020")));
  fs.writeFileSync(path.join(dir, "tres.json"),
    JSON.stringify(ficha("Tres", "Otro", "SHAMAN", "Ver Logro", "Ver Logro", "Ver Logro")));

  const script = path.join(__dirname, "..", "scripts", "importar_perfiles.js");
  const salida = execFileSync(process.execPath, [script, dir], { encoding: "utf8" });

  const numero = (etiqueta) => {
    const m = new RegExp(etiqueta + ": (\\d+)").exec(salida);
    return m ? Number(m[1]) : -1;
  };

  comprobar(numero("Archivos JSON") === 3, "lee los tres archivos");
  comprobar(numero("Fichas válidas") === 2, "la ficha repetida se colapsa");
  comprobar(numero("Duplicadas dentro de la carpeta") === 1, "detecta el duplicado exacto");
  comprobar(numero("Errores de lectura/validación") === 0, "no hay errores de validación");
  comprobar(numero("Fichas sin ninguna de las tres fechas") === 1, "cuenta la ficha sin fechas");
  const normalizadas = /Clases normalizadas[^:]*: (\d+)/.exec(salida);
  comprobar(normalizadas && Number(normalizadas[1]) === 2, "normaliza PALADIN y SHAMAN");
  comprobar(salida.includes("Simulación: no se ha escrito nada"),
    "sin --aplicar no toca la base");
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}

if (fallos) {
  console.error(`\n${fallos} fallo(s).`);
  process.exit(1);
}
console.log("TODO CORRECTO");
