// Ticket and pull-request mentions in a note. Builds links from config.json only.
// With no trackers and no prs settings, every function is a no-op and returns empty results.
const fs = require('fs'), cfg = require('./config.js');

const prefixes = [...new Set((cfg.trackers || []).flatMap(t => (t.prefixes || []).map(p => String(p || '').trim()).filter(p => /^[A-Za-z][A-Za-z0-9]{0,15}$/.test(p))))];
const PREFIX = prefixes.length ? prefixes.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') : '';
const prsOn = !!(cfg.prs && (cfg.prs.urlTemplate || cfg.prs.prsFile));
const trackersOn = prefixes.length > 0;
const enabled = prsOn || trackersOn;
const VALID = enabled
  ? new RegExp('^(?:' + [prsOn ? 'pr:\\d{1,6}' : '', PREFIX ? '(?:' + PREFIX + ')-\\d{1,6}' : ''].filter(Boolean).join('|') + ')$', 'i')
  : /^(?!)$/;

const fill = (tpl, vars) => String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] == null ? '' : String(vars[k]));
const trackerFor = id => (cfg.trackers || []).find(t => (t.prefixes || []).some(p => id.toUpperCase().startsWith(String(p).toUpperCase() + '-')));

let cache = {};
function abiertas() {
  if (!cfg.prs.prsFile) return cache.map || new Map();
  try {
    const m = fs.statSync(cfg.prs.prsFile).mtimeMs; if (cache.m === m) return cache.map;
    const j = JSON.parse(fs.readFileSync(cfg.prs.prsFile, 'utf8'));
    const list = Array.isArray(j) ? j : (j.prs || []);
    const stamp = j.generated_at || j.generatedAt;
    const fresh = !stamp || Date.now() - new Date(stamp) < 864e5;
    const map = new Map();
    for (const p of list) {
      const n = p.number || (/\/(?:pull|pulls|pull-requests|merge_requests)\/(\d+)/.exec(p.link || p.url || '') || [])[1] || (/(\d+)$/.exec(p.key || '') || [])[1];
      if (n) map.set('pr:' + n, { title: String(p.title || '').slice(0, 160), open: fresh, url: p.link || p.url || '' });
    }
    cache = { m, map }; return map;
  } catch { return cache.map || new Map(); }
}

function buscar(txt) {
  if (!enabled) return [];
  const out = new Set(), t = String(txt || ''), open = abiertas();
  if (prsOn) {
    const tpl = cfg.prs.urlTemplate;
    if (tpl && tpl.includes('{n}')) {
      const esc = tpl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('\\{n\\}', '(\\d{1,6})');
      try { for (const m of t.matchAll(new RegExp(esc, 'gi'))) out.add('pr:' + m[1]); } catch {}
    }
    for (const m of t.matchAll(/https?:\/\/[^\s)"']+\/(?:pull|pulls|pull-requests|merge_requests)\/(\d{1,6})\b/gi)) out.add('pr:' + m[1]);
    for (const m of t.matchAll(/(?:#|\bPRs?\s*#?|\bpull[- ]requests?\s*#?|\bmerge[- ]requests?\s*#?)(\d{1,6})\b/gi)) out.add('pr:' + m[1]);
    for (const m of t.matchAll(/(?<![\w#/.-])(\d{2,6})(?![\w/.-]?\d)\b/g)) if (open.has('pr:' + m[1])) out.add('pr:' + m[1]);
  }
  if (PREFIX) for (const m of t.matchAll(new RegExp('(?<![A-Za-z0-9])(' + PREFIX + ')-(\\d{1,6})(?!\\d)', 'gi'))) out.add(m[1].toUpperCase() + '-' + m[2]);
  return [...out];
}

function ficha(id) {
  id = String(id || '');
  if (!enabled) return { id, label: id, url: '', title: '', open: false };
  const pr = /^pr:(\d{1,6})$/i.exec(id);
  if (pr) {
    const n = pr[1], p = abiertas().get('pr:' + n);
    const url = (p && p.url) || fill(cfg.prs.urlTemplate, { n, id: n });
    return { id: 'pr:' + n, label: 'PR ' + n, url, title: p ? p.title : '', open: !!(p && p.open) };
  }
  const ticket = PREFIX && new RegExp('^(' + PREFIX + ')-(\\d{1,6})$', 'i').exec(id);
  if (ticket) {
    const key = ticket[1].toUpperCase() + '-' + ticket[2], tr = trackerFor(key);
    return { id: key, label: key, url: tr ? fill(tr.urlTemplate, { id: key, prefix: ticket[1].toUpperCase(), n: ticket[2] }) : '', title: '', open: false };
  }
  return { id, label: id, url: '', title: '', open: false };
}

function deTarea(texto, fijos) {
  if (!enabled) return [];
  const pin = String(fijos || '').split(/\s+/).filter(x => VALID.test(x)).map(x => ficha(x).id);
  const ids = [...new Set([...pin, ...buscar(texto)])], out = new Map(ids.map(i => [i, { ...ficha(i), pin: pin.includes(i) }]));
  for (const i of ids) {
    if (i.startsWith('pr:')) {
      const p = abiertas().get(i);
      for (const k of p ? buscar(p.title).filter(x => !x.startsWith('pr:')) : []) if (!out.has(k)) out.set(k, { ...ficha(k), de: ficha(i).label });
    } else for (const [k, p] of abiertas()) if (!out.has(k) && buscar(p.title).includes(i)) out.set(k, { ...ficha(k), de: i });
  }
  return [...out.values()].sort((a, b) => b.id.startsWith('pr:') - a.id.startsWith('pr:'));
}

function publico() {
  return {
    enabled, prefixes, prs: prsOn,
    ticketUrl: (cfg.trackers[0] && cfg.trackers[0].urlTemplate) || '',
    prUrl: cfg.prs.urlTemplate || '',
    placeholder: trackersOn || prsOn ? [trackersOn ? prefixes[0] + '-42' : '', prsOn ? '#123' : '', 'or a link'].filter(Boolean).join(', ') : '',
  };
}

module.exports = { buscar, ficha, deTarea, VALID, enabled, publico };
