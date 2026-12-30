// Para las pruebas que encienden un servidor: un puerto sin usar, fuera de los que el sistema reparte a las conexiones que salen (en Linux, desde el 32768).
const net = require('net');
const libre = () => new Promise(si => { const p = 10000 + Math.floor(Math.random() * 22000), s = net.createServer().once('error', () => si(libre())).listen(p, '127.0.0.1', () => s.close(() => si(p))); });
module.exports = { libre };
