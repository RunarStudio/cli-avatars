// Las direcciones de un PR o un commit escritas en la nota, como botones. No hace falta configurar nada, y el tablero no las abre por su cuenta.
const DIR=/https:\/\/[^\s<>"'`()[\]{}|\\]+/gi;
const PR=/\/([^/]+)(?:\/-)?\/(?:pull|pulls|pull-requests|pullrequest|merge_requests)\/(\d{1,9})(?=\/|$)/i,COMMIT=/\/([^/]+)(?:\/-)?\/commits?\/([0-9a-f]{7,64})(?=\/|$)/i;
// Una por PR o commit, aunque la nota la repita o lleve a otra de sus pestañas
export function enlacesNota(texto){const m=new Map();
  for(const[x]of String(texto||'').matchAll(DIR)){let u;try{u=new URL(x.replace(/[.,;:!?*_~]+$/,''))}catch{continue}
    if(u.username||u.password)continue;const p=PR.exec(u.pathname),c=!p&&COMMIT.exec(u.pathname),r=p||c;if(!r)continue;
    let repo=r[1];try{repo=decodeURIComponent(repo)}catch{}
    const k=(u.host+u.pathname.slice(0,r.index+r[0].length)).toLowerCase();if(!m.has(k))m.set(k,{url:u.href,tipo:p?'pr':'commit',l:(p?'PR '+r[2]:'commit '+r[2].slice(0,7).toLowerCase())+' · '+repo})}
  return[...m.values()]}
export const htmlEnlaces=(t,{esc,icono})=>{const l=enlacesNota((t.next||'')+'\n'+(t.body||''));return l.length?`<h3>Enlaces</h3><div id="penlaces" class="fichips">${l.map(x=>`<a class="fchip" href="${esc(x.url)}" title="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${icono(x.tipo)}${esc(x.l)}</a>`).join('')}</div>`:''};
