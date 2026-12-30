// Lo que el tablero no necesita hasta abrir una tarea hecha hace tiempo, y el recorte desde la última lectura.
// El resumen de rastro se queda: recuentos, marcas e historial lo leen sin abrir la tarea.
const DIAS = 2 * 864e5;

function floja(t, ahora) {
  if (t.status !== 'done' || !t.cierre || ahora - t.cierre < DIAS) return t;
  return { ...t, floja: 1 };
}

function aligera(s, ahora = Date.now()) {
  if (!s?.tasks) return s;
  s.tasks = s.tasks.map(t => floja(t, ahora));
  return s;
}

function recorte(antes, ahora) {
  if (!antes || !ahora) return ahora;
  const prev = new Map(antes.tasks.map(t => [t.file, JSON.stringify(t)]));
  const vivos = new Set(ahora.tasks.map(t => t.file));
  return {
    ...ahora,
    delta: true,
    tasks: ahora.tasks.filter(t => prev.get(t.file) !== JSON.stringify(t)),
    fuera: antes.tasks.filter(t => !vivos.has(t.file)).map(t => t.file),
  };
}

function junta(antes, d) {
  if (!d?.delta) return d;
  const m = new Map((antes?.tasks || []).map(t => [t.file, t]));
  for (const f of d.fuera || []) m.delete(f);
  for (const t of d.tasks || []) m.set(t.file, t);
  const { fuera, delta, ...resto } = d;
  return { ...resto, tasks: [...m.values()] };
}

module.exports = { aligera, recorte, junta, floja };
