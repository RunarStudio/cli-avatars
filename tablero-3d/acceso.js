// Quién puede pedir algo: la página de este PC y, si se configura, una sola dirección https más (la de `tailscale serve`).
function acceso(port, origin) {
  const deAqui = ['localhost', '127.0.0.1'].map(h => `${h}:${port}`), locales = deAqui.map(h => 'http://' + h);
  let fuera = '';
  if (origin) {
    const o = String(origin).trim().replace(/\/$/, '').toLowerCase();
    if (!/^https:\/\/[a-z\d-]+(\.[a-z\d-]+)+(:\d+)?$/.test(o) || !URL.canParse(o) || new URL(o).origin !== o)
      throw new Error(`"origin" no vale: ${JSON.stringify(origin)}. Tiene que ser una dirección https completa, sin rutas ni comodines, como https://mi-pc.mi-red.ts.net`);
    fuera = o;
  }
  const deFuera = q => !!fuera && q.headers.host === fuera.slice(8) && !q.headers['tailscale-funnel-request']; // lo de Funnel llega de internet: nunca
  return {
    fuera, deFuera,
    host: q => deAqui.includes(q.headers.host) || deFuera(q),
    origen: q => deFuera(q) ? q.headers.origin === fuera : locales.includes(q.headers.origin),
  };
}
module.exports = acceso;
