"use strict";

// Crea la tabla que guarda las migraciones analizadas.
//
//   vercel env run -- node scripts/crear_tabla_migraciones.js
//
// La conexión sale de DATABASE_URL, que la integración de Neon deja en el
// proyecto de Vercel. Se puede ejecutar más de una vez: todo es IF NOT EXISTS.

const { neon } = require("@neondatabase/serverless");

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "Falta DATABASE_URL. Ejecuta el script con `vercel env run -- node " +
      "scripts/crear_tabla_migraciones.js`."
    );
  }

  const sql = neon(process.env.DATABASE_URL);

  await sql`
    CREATE TABLE IF NOT EXISTS migraciones (
      id BIGSERIAL PRIMARY KEY,
      huella CHAR(64) NOT NULL UNIQUE,
      nombre_interno TEXT NOT NULL,
      nombre_externo TEXT NOT NULL DEFAULT '',
      clase TEXT NOT NULL DEFAULT '',
      fecha_nivel_10 DATE,
      fecha_nivel_80 DATE,
      fecha_logro_891 DATE,
      creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS migraciones_clase_idx
      ON migraciones (lower(clase))
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS migraciones_fechas_idx
      ON migraciones (fecha_nivel_10, fecha_nivel_80, fecha_logro_891)
  `;

  console.log("Tabla migraciones lista.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
