/* Prueba de los datos que se envían al registro de migraciones.
 *
 *   node pruebas/prueba_registro.js
 *
 * Solo deben viajar los seis campos que identifican la ficha, con las fechas
 * en formato ISO y sin inventar valores cuando el logro no aparece.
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
  comprobar(real === esperado, mensaje + ` (esperado ${JSON.stringify(esperado)}, real ${JSON.stringify(real)})`);
}

console.log("=== FICHA DEL EJEMPLO ===");
const perfil = ctx.parsear(fs.readFileSync(path.join(WEB, "ejemplo.txt"), "utf8"));
const datos = ctx.datosMigracion(perfil);
comprobar(datos && typeof datos === "object", "datosMigracion devuelve un objeto");
igual(datos.nombreInterno, "pj_falso", "nombre interno");
igual(datos.nombreExterno, "pj_falso_warmane", "nombre externo");
igual(datos.clase, "Pícaro", "clase");
igual(datos.fechaNivel10, "2026-02-22", "fecha del Nivel 10");
igual(datos.fechaNivel80, "2026-04-03", "fecha del Nivel 80");
igual(datos.fechaLogro891, "2026-02-28", "fecha del logro 891");
igual(Object.keys(datos).length, 6, "solo se envían seis campos");

console.log("=== FICHA INCOMPLETA ===");
const vacia = ctx.datosMigracion({
  nombre: "  Prueba  ", remoto: "", clase: "",
  logros: new Map([[6, "2026-01-02"], [13, "no es fecha"]]),
});
comprobar(vacia && typeof vacia === "object", "una ficha parcial también se registra");
igual(vacia.nombreInterno, "Prueba", "se recorta el nombre interno");
igual(vacia.nombreExterno, "", "sin nombre externo queda vacío");
igual(vacia.clase, "", "sin clase queda vacío");
igual(vacia.fechaNivel10, "2026-01-02", "se conserva la fecha válida");
igual(vacia.fechaNivel80, null, "una fecha con formato raro no se envía");
igual(vacia.fechaLogro891, null, "un logro ausente no se envía");

console.log("=== SIN NOMBRE ===");
igual(ctx.datosMigracion({ nombre: "   ", logros: new Map() }), null,
      "sin nombre interno no hay nada que registrar");
igual(ctx.datosMigracion(null), null, "sin perfil no se registra");

if (fallos) {
  console.error(`\n${fallos} fallo(s).`);
  process.exit(1);
}
console.log("\nTODO CORRECTO");
