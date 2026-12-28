// node --test : el índice de una tarea, listo para pegar en un chat.
const test = require('node:test'), ok = require('node:assert/strict');
let I;
test.before(async () => { I = await import('./indice.js'); });

test('una tarea normal lleva título, estado, turno, IA, paso, resumen y nota', () => {
  const t = {
    title: 'Panel limpio', status: 'active', priority: 'high', toca: 'Me', ia: 'Claude', ia_bot: '',
    next: 'Revisar el compositor', body: '---\ntype: task\n---\n# Panel limpio\n\nHay que dejar el envío a las IAs.\n',
    path: 'C:\\tareas\\Panel limpio.md',
  };
  const s = I.indiceTarea(t, { zona: 'Me toca', dueño: 'Me' });
  ok.match(s, /^Tarea: «Panel limpio»$/m);
  ok.match(s, /Estado: active · Columna: Me toca · Prioridad: high/);
  ok.match(s, /^Turno: Me$/m);
  ok.match(s, /^IA: Claude$/m);
  ok.match(s, /^Siguiente paso: Revisar el compositor$/m);
  ok.match(s, /^Resumen: Hay que dejar el envío a las IAs\.$/m);
  ok.match(s, /^Nota: C:\/tareas\/Panel limpio\.md$/m);
  ok.doesNotMatch(s, /Pregunta abierta/);
  ok.doesNotMatch(s, /Permanente/);
});

test('con pregunta abierta sale la pregunta y no el resumen', () => {
  const t = { title: 'Duda', status: 'waiting', priority: 'medium', toca: 'Daniel', ia: 'Grok', ia_bot: 'Nora', next: '', body: '# Duda\nTexto largo de la nota.', path: '/vault/Duda.md', pregunta: '¿Seguimos con Cursor?' };
  const s = I.indiceTarea(t, { zona: 'Otros / espera', pregunta: '¿Seguimos con Cursor?' });
  ok.match(s, /^Tarea: «Duda»$/m);
  ok.match(s, /^IA: Grok · Nora$/m);
  ok.match(s, /^Pregunta abierta: ¿Seguimos con Cursor\?$/m);
  ok.doesNotMatch(s, /^Resumen:/m);
  ok.match(s, /^Nota: \/vault\/Duda\.md$/m);
});

test('una permanente incluye el horario', () => {
  const t = {
    title: 'Correr', status: 'active', priority: 'low', toca: 'Me', ia: 'Cursor', next: 'Salir 5 km',
    permanente: '1', repite: 'weekdays', weekdays: '1,3,5',
    perm: { badge: 'L X V', cuando: 'toca hoy' },
    body: '# Correr\nSalir a correr.', path: '/tareas/Correr.md',
  };
  const s = I.indiceTarea(t, { zona: 'Permanentes' });
  ok.match(s, /^Tarea: «Correr»$/m);
  ok.match(s, /Columna: Permanentes/);
  ok.match(s, /^Permanente: L X V · toca hoy$/m);
  ok.match(s, /^Siguiente paso: Salir 5 km$/m);
  ok.match(s, /^IA: Cursor$/m);
});
