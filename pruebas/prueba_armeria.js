/* Prueba del enlace a la armería externa.
 *
 *   node pruebas/prueba_armeria.js
 *
 * Solo debe aparecer para fichas de Warmane o de Aura (cualquiera de sus
 * realmlist); el nombre que se enlaza es el del servidor remoto.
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

console.log("=== WARMANE ===");
const w = ctx.armeriaDe({
  remoto: "Cheekoo", nombre: "Dilocko",
  servidorOrigen: "logon.warmane.com", reinoOrigen: "Onyxia",
});
comprobar(!!w && w.servidor === "Warmane", "servidor: " + JSON.stringify(w));
comprobar(!!w && w.url === "https://armory.warmane.com/search/Cheekoo",
          "url: " + JSON.stringify(w && w.url));

console.log("=== AURA, REALMLIST USA ===");
const a1 = ctx.armeriaDe({
  remoto: "Wiigg", servidorOrigen: "usa.wowaura.com:3200",
  reinoOrigen: "Aura 3.3.5",
});
comprobar(!!a1 && a1.servidor === "Aura", "servidor: " + JSON.stringify(a1));
comprobar(!!a1 && a1.url === "https://armeria.wowaura.com/personaje?name=Wiigg",
          "url: " + JSON.stringify(a1 && a1.url));

console.log("=== AURA, REALMLIST WOW ===");
const a2 = ctx.armeriaDe({
  remoto: "Trolsticio", servidorOrigen: "wow.wowaura.com:3200",
});
comprobar(!!a2 && a2.servidor === "Aura", "servidor: " + JSON.stringify(a2));
comprobar(!!a2 && a2.url.indexOf("name=Trolsticio") > 0, "url: " + JSON.stringify(a2 && a2.url));

console.log("=== AURA SOLO POR EL REINO DE ORIGEN ===");
const a3 = ctx.armeriaDe({ remoto: "Personaje", reinoOrigen: "Aura 3.3.5" });
comprobar(!!a3 && a3.servidor === "Aura", "servidor: " + JSON.stringify(a3));

console.log("=== OTRO SERVIDOR ===");
const otro = ctx.armeriaDe({
  remoto: "Personaje", servidorOrigen: "logon.ejemplo.com",
  reinoOrigen: "Aura 3.3.5".replace("Aura", "Otra"), reino: "Aura",
});
comprobar(otro === null, "no debería enlazar: " + JSON.stringify(otro));

console.log("=== SIN NOMBRE REMOTO ===");
const sinNombre = ctx.armeriaDe({ servidorOrigen: "logon.warmane.com" });
comprobar(sinNombre === null, "sin nombre: " + JSON.stringify(sinNombre));
const soloInterno = ctx.armeriaDe({ nombre: "Dilocko", servidorOrigen: "logon.warmane.com" });
comprobar(soloInterno === null, "no debe usar el nombre interno: " + JSON.stringify(soloInterno));

console.log("=== NOMBRE CON ESPACIOS Y ACENTOS ===");
const raro = ctx.armeriaDe({ remoto: "Pep e/Ñ", servidorOrigen: "logon.warmane.com" });
comprobar(!!raro && raro.url === "https://armory.warmane.com/search/Pep%20e%2F%C3%91",
          "url codificada: " + JSON.stringify(raro && raro.url));

if (fallos) {
  console.log(`\n${fallos} fallo(s)`);
  process.exit(1);
}
console.log("\nTODO CORRECTO");
