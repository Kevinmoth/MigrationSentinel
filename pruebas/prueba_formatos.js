/* Prueba de los dos formatos de ficha.
 *
 *   node pruebas/prueba_formatos.js
 *
 * El panel formateado trae el nombre de cada logro y el oro convertido; el
 * panel sin formatear trae solo IDs, el oro en cobre y la clase en inglés.
 * Ambos deben producir exactamente el mismo perfil.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const WEB = path.join(__dirname, "..", "web");

const ctx = {
  console,
  document: {
    createElement: () => ({ set onload(_) {}, set onerror(_) {} }),
    head: { appendChild() {} },
  },
  window: {},
  esc: (s) => String(s == null ? "" : s),
  Promise, Set, Map, Number, String, JSON, encodeURIComponent,
};
ctx.globalThis = ctx;
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ["datos.js", "iconos.js", "iconos-ids.js", "iconos-ui.js",
                 "iconos-habilidades.js", "motor.js"]) {
  vm.runInContext(fs.readFileSync(path.join(WEB, f), "utf8"), ctx, { filename: f });
}

let fallos = 0;
function comprobar(ok, mensaje) {
  if (!ok) {
    fallos++;
    console.error("FALLA: " + mensaje);
  }
}
function igual(real, esperado, mensaje) {
  comprobar(real === esperado,
    `${mensaje} (esperado ${JSON.stringify(esperado)}, real ${JSON.stringify(real)})`);
}
function igualJSON(real, esperado, mensaje) {
  const a = JSON.stringify(real), b = JSON.stringify(esperado);
  comprobar(a === b, `${mensaje}\n  esperado: ${b}\n  real:     ${a}`);
}

const cabecera = (nombre, clase, raza, oro) => `
Migraciones - Información del Personaje: ${nombre} - (Thalassa)
${nombre}
${clase} - ${raza}
Información del personaje
Nombre del PJ en el Servidor Remoto
Remoto
Servidor del que Provienes
logon.warmane.com
Locale
esES
Build
12340
Reino
Warmane
Genero
Femenino
Clase
${clase}
Raza
${raza}
Nivel
80
Oro
${oro}
Muertes
10
Puntos de Honor
20
Puntos de Arena
30
Logros
`;

const formateado = cabecera("PruebaFormato", "Chamán", "Draenei",
  "7934 de oro, 71 de plata y 58 de cobre") +
`#\tID\tNombre del logro\tFecha\tEnlace Armería
1\t6\tNivel 10\t20-10-2014\tVer Logro
2\t13\tNivel 80\t13-11-2014\tVer Logro
3\t891\t¡Arre!\t21-10-2014\tVer Logro`;

const sinFormatear = cabecera("PruebaFormato", "SHAMAN", "Draenei", "79347158") +
`#\tID\tFecha\tEnlace Armería\tOpciones
1\t6\t20-10-2014\tVer Logro\t-
2\t13\t13-11-2014\tVer Logro\t-
3\t891\t21-10-2014\tVer Logro\t-`;

console.log("=== FORMATEADO ===");
const a = ctx.parsear(formateado);
igual(a.clase, "Chamán", "clase formateada");
igual(a.oro, 7934, "oro formateado");
igual(a.logros.size, 3, "logros formateados");

console.log("=== SIN FORMATEAR ===");
const b = ctx.parsear(sinFormatear);
igual(b.clase, "Chamán", "traduce SHAMAN a Chamán");
igual(b.raza, "Draenei", "raza sin formatear");
igual(b.oro, 7934, "convierte el cobre a oro");
igual(b.logros.size, 3, "lee los logros sin la columna de nombre");
igual(b.logros.get(6), "2014-10-20", "fecha del Nivel 10 sin desplazar");
igual(b.logros.get(13), "2014-11-13", "fecha del Nivel 80 sin desplazar");
igual(b.logros.get(891), "2014-10-21", "fecha de ¡Arre! sin desplazar");
igual(b.nombres.get(6), "Nivel 10", "nombre del Nivel 10 desde el catálogo");
igual(b.nombres.get(13), "Nivel 80", "nombre del Nivel 80 desde el catálogo");
igual(b.nombres.get(891), "¡Arre!", "nombre de ¡Arre! desde el catálogo");

console.log("=== MISMO PERFIL ===");
igualJSON([...b.logros.entries()], [...a.logros.entries()], "mismas fechas de logros");
igualJSON([...b.nombres.entries()], [...a.nombres.entries()], "mismos nombres de logros");
igual(b.oro, a.oro, "mismo oro");
igual(b.clase, a.clase, "misma clase");
igual(b.raza, a.raza, "misma raza");

console.log("=== OTRAS ETIQUETAS EN INGLÉS ===");
const ingles = cabecera("PruebaIngles", "PALADIN", "Night Elf", "0") +
`#\tID\tFecha\tEnlace Armería\tOpciones
1\t6\t01-02-2020\tVer Logro\t-`;
const c = ctx.parsear(ingles);
igual(c.clase, "Paladín", "traduce PALADIN");
igual(c.raza, "Elfo Nocturno", "traduce Night Elf");
igual(c.oro, 0, "convierte 0 cobre a 0 oro");

if (fallos) {
  console.error(`\n${fallos} fallo(s).`);
  process.exit(1);
}
console.log("\nTODO CORRECTO");
