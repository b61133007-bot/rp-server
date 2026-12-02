const WebSocket = require('ws');
const wss = new WebSocket.Server({ port: process.env.PORT || 3000 });
const players = {};
let nextId = 1;

function broadcast(obj, exceptId) {
  const data = JSON.stringify(obj);
  wss.clients.forEach(function (c) {
    if (c.readyState === 1 && c.pid !== exceptId) c.send(data);
  });
}

wss.on('connection', function (ws) {
  ws.pid = nextId++;
  const p = { id: ws.pid, name: 'Guest' + ws.pid, x: 0, z: 0, ry: 0 };
  players[ws.pid] = p;
  ws.send(JSON.stringify({ t: 'init', id: p.id, players: players }));
  broadcast({ t: 'join', p: p }, p.id);

  ws.on('message', function (raw) {
    let m;
    try { m = JSON.parse(raw); } catch (e) { return; }
    if (m.t === 'name') {
      const n = String(m.name || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 16);
      if (n.length < 2) return;
      p.name = n;
      broadcast({ t: 'name', id: p.id, name: p.name });
    } else if (m.t === 'move') {
      const x = Number(m.x), z = Number(m.z), ry = Number(m.ry);
      if (!isFinite(x) || !isFinite(z) || !isFinite(ry)) return;
      p.x = Math.max(-500, Math.min(500, x));
      p.z = Math.max(-500, Math.min(500, z));
      p.ry = ry;
      broadcast({ t: 'move', id: p.id, x: p.x, z: p.z, ry: p.ry }, p.id);
    } else if (m.t === 'chat') {
      let text = String(m.text || '').slice(0, 120);
      let kind = 'say';
      if (text.indexOf('/me ') === 0) { kind = 'me'; text = text.slice(4); }
      else if (text.indexOf('/do ') === 0) { kind = 'do'; text = text.slice(4); }
      if (!text) return;
      broadcast({ t: 'chat', kind: kind, name: p.name, text: text });
    }
  });

  ws.on('close', function () {
    delete players[ws.pid];
    broadcast({ t: 'leave', id: ws.pid });
  });
});
console.log('RP server started');
