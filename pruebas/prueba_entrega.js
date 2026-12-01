/* Prueba del parseo de la entrega de objetos de la bitacora.
 *
 *   node pruebas/prueba_entrega.js
 *
 * La bitacora anota la entrega como "[id - cantidad]" repetido; el motor debe
 * quedarse con los pares utiles (sin los huecos [0 - 0]) para que la ficha los
 * pueda mostrar con nombre y cantidad.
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
  Promise, Set, Map, Number, String, JSON,
};
ctx.globalThis = ctx;
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(WEB, "datos.js"), "utf8"), ctx, { filename: "datos.js" });
vm.runInContext(fs.readFileSync(path.join(WEB, "motor.js"), "utf8") +
  "\n;this.itemsEntrega = itemsEntrega; this.parsear = parsear;", ctx, { filename: "motor.js" });

let fallos = 0;
function comprobar(ok, mensaje) {
  if (ok) {
    console.log("  ok  " + mensaje);
  } else {
    fallos++;
    console.log("  FALLO  " + mensaje);
  }
}

const estado = "(WEB) (Procesando) Entrega de items: " +
  "[47078 - 1] [47147 - 2] [33699 - 1] [0 - 0] [0 - 3] [6948 - 1]";
const items = ctx.itemsEntrega(estado);
comprobar(Array.isArray(items) && items.length === 4, "descarta los huecos y deja 4 objetos");
comprobar(items[0].id === 47078 && items[0].cantidad === 1, "lee el primer par [47078 - 1]");
comprobar(items[1].id === 47147 && items[1].cantidad === 2, "lee el segundo par [47147 - 2]");
comprobar(items[3].id === 6948 && items[3].cantidad === 1, "lee el ultimo par [6948 - 1]");
comprobar(ctx.itemsEntrega("(WEB) Jugador entra en migración") === null,
  "una linea normal no es una entrega");

const texto = [
  "Migrador Logs",
  "#\tEstado\tFecha",
  "1\t" + estado + "\t2026-11-29 23:10:22",
  "2\t(WEB) (Procesando) Finalizada\t2026-11-29 23:10:22",
].join("\n");
const p = ctx.parsear(texto);
comprobar(p.logs.length === 2, "parsea las dos lineas de la bitacora");
comprobar(p.logs[0].items && p.logs[0].items.length === 4, "la primera linea lleva sus objetos");
comprobar(p.logs[1].items === null, "la linea final no lleva objetos");
comprobar(p.extraido === "2026-11-29", "conserva la fecha de extraccion");

console.log(fallos ? "\nHAY FALLOS" : "\nTODO CORRECTO");
process.exit(fallos ? 1 : 0);
