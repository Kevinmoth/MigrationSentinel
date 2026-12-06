// Comprobación mínima de la capa de funciones de Vercel.
// Aquí vivirán los endpoints del backend; de momento solo confirma que la
// función responde y que el despliegue tiene runtime de servidor.
module.exports = function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Método no permitido' });
  }

  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({
    ok: true,
    servicio: 'migration-sentinel',
    version: '1.4.0',
  });
};
