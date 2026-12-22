/** Aspecto antes del primer fotograma. Es un script clásico para que la página no parpadee; skins.js usa lo mismo. */
(() => {
  // Signal Deck, lo que se ve sin elegir nada: igual que v3/skins/signal_deck/tokens.json
  const DECK = {
    scheme: 'dark', '--bg': '#0c1216', '--surface': '#141d23', '--surface-raised': '#1b272f', '--border': '#2c3c46', '--text': '#e8eff2',
    '--text-muted': '#9db0ba', '--focus': '#ffd166', '--accent': '#5cc8d7', '--on-accent': '#07181c', '--danger': '#ff8a7c',
    '--human': '#ffb347', '--on-human': '#241400', '--human-surface': '#2b2216', '--ai': '#8fb6c4', '--ai-surface': '#141d23',
    '--unassigned': '#94a3ab', '--state-working': '#5fd39a', '--state-thinking': '#a9a4f5', '--state-waiting': '#ff7b6b',
    '--state-idle': '#94a3ab', '--state-stale': '#7f8d95', '--state-ended': '#75838b', '--scene-sky': '#101a21',
    '--scene-ground': '#22313a', '--font-body': 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif',
    '--font-display': 'ui-monospace, "Cascadia Code", Menlo, Consolas, "Noto Sans Mono", monospace', '--base': '15px', '--strong': '700',
    '--r-2': '2px', '--r-1': '2px', '--line': '1px', shadow: 'none', density: 'compact', layout: 'scene_first', '--scene-h': '160px',
    motion: 'subtle', '--ms': '90ms',
  };
  const root = document.documentElement;
  let names = [];

  /** Cambia el tema de una vez; lo que no venga en `style` vuelve al valor de clean. */
  function paint(style) {
    const put = (name, value) => {
      if (!name.startsWith('--')) root.dataset[name] = value;
      else if (value) root.style.setProperty(name, value);
      else root.style.removeProperty(name);
    };
    names.filter((name) => !Object.hasOwn(style, name)).forEach((name) => put(name, ''));
    names = Object.keys(style);
    names.forEach((name) => put(name, String(style[name])));
    document.querySelector('meta[name=theme-color]').content = style['--bg'] ?? '#f5f6f8';
  }

  const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const saved = read('cav3.ui.v1')?.themeId;
  const id = typeof saved === 'string' ? saved : null;
  const last = read('cav3.paint.v1');
  window.cav3Theme = { DECK, paint };
  try { paint(id && last?.id === id ? last.style : id === 'clean' ? {} : DECK); } catch { paint(DECK); }
})();
