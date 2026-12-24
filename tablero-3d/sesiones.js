// Dónde guarda la app de Claude sus chats de Code. En Windows puede ser %APPDATA% o %LOCALAPPDATA%/Claude-Data/<paquete>.
const fs = require('fs'), path = require('path');
const NOMBRE = 'claude-code-sessions', { APPDATA = '', LOCALAPPDATA } = process.env;
function carpetasSesiones() {
  const l = [path.join(APPDATA, 'Claude', NOMBRE)];
  if (LOCALAPPDATA) try { const d = path.join(LOCALAPPDATA, 'Claude-Data'); for (const p of fs.readdirSync(d)) l.push(path.join(d, p, NOMBRE), path.join(d, p, 'Claude', NOMBRE)); } catch {}
  const hay = l.filter(d => fs.existsSync(d));
  return hay.length ? hay : l.slice(0, 1);
}
module.exports = { carpetasSesiones };
