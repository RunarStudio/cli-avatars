// Aviso al navegador cuando cambia el tablero. El cliente, si esto no llega, sigue preguntando.
function crearVivo() {
  const clientes = new Set();
  let marca = '';
  function manda(linea) {
    for (const r of clientes) try { r.write(linea); } catch { clientes.delete(r); }
  }
  return {
    abre(q, r) {
      r.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
        'X-Content-Type-Options': 'nosniff',
      });
      r.write('retry: 4000\n\n');
      clientes.add(r);
      const late = setInterval(() => { try { r.write(': ping\n\n'); } catch { clearInterval(late); clientes.delete(r); } }, 15000);
      const cierra = () => { clearInterval(late); clientes.delete(r); };
      q.on('close', cierra); r.on('close', cierra);
    },
    mira(nueva) {
      if (!nueva || nueva === marca) return false;
      const habia = !!marca; marca = nueva;
      if (habia) manda('data: cambio\n\n');
      return habia;
    },
    get n() { return clientes.size; },
  };
}
module.exports = { crearVivo };
