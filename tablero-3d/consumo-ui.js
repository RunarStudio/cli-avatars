// El consumo de Claude por tarjeta: la cifra en su columna y la lista de mayor a menor. Solo tokens, sin cuotas.
const corto = n => n >= 1e9 ? (n / 1e9).toFixed(1) + 'G' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n);

export function crearConsumo({ esc, estado, abre }) {
  const d = document.createElement('dialog'); d.id = 'consumo'; d.setAttribute('aria-label', 'Consumo de Claude por tarjeta');
  const css = document.createElement('style');
  css.textContent = '#consumo{width:min(560px,94vw);max-height:80vh;overflow:auto}#consumo ol{padding-left:22px}#consumo li{margin:0 0 10px}#consumo li button{text-align:left}.consumo-det{font-size:13px;color:var(--mute)}.consumo-det summary{cursor:pointer}';
  document.head.append(css); document.body.append(d);

  const partes = c => `salida ${corto(c.salida)} · entrada y escritura de caché ${corto(c.entrada)} · lectura de caché ${corto(c.lectura)}`;
  const detalle = c => Object.entries(c.modelos).sort((a, b) => b[1].total - a[1].total).map(([m, v]) => `<div><b>${esc(m)}</b> ${corto(v.total)}: ${partes(v)}</div>`).join('') +
    c.sesiones.map(s => `<div>Sesión ${esc(s.sesion.slice(0, 8))}: contexto actual ${s.contexto == null ? 'sin datos' : corto(s.contexto)}</div>`).join('');

  const boton = () => '<button id="abre-consumo">Consumo</button>';
  const linea = t => t.consumo ? `<details class="consumo-det"><summary>Claude: ${corto(t.consumo.total)} tokens (${partes(t.consumo)})</summary>${detalle(t.consumo)}</details>` : '';

  function muestra() {
    const S = estado(), l = S.tasks.filter(t => t.consumo).sort((a, b) => b.consumo.total - a.consumo.total);
    d.innerHTML = `<h2>Consumo de Claude</h2>${S.consumoError ? `<p>${esc(S.consumoError)}</p>` : ''}${l.length
      ? `<ol>${l.map(t => `<li><button data-f="${esc(t.file)}">${esc(t.title)}</button> <b>${corto(t.consumo.total)}</b><div class="consumo-det">${partes(t.consumo)}</div></li>`).join('')}</ol>`
      : '<p>Ninguna tarjeta tiene sesiones apuntadas. Usa <code>node consumo.js asociar</code>.</p>'}<form method="dialog"><button>Cerrar</button></form>`;
    d.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { d.close(); abre(b.dataset.f); });
    if (!d.open) d.showModal();
  }
  return { boton, linea, muestra, cierra: () => d.close() };
}
