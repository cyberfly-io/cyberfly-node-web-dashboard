import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

export function attachSignaling(server) {
  const wsServer = new WebSocketServer({ noServer: true, maxPayload: 65536 });
  const rooms = new Map();

  server.on('upgrade', (request, socket, head) => {
    if (request.url !== '/stream-signaling') return;
    let originHost;
    try { originHost = new URL(request.headers.origin).host; } catch { /* invalid origin */ }
    if (originHost !== request.headers.host || wsServer.clients.size >= 2048) {
      socket.destroy();
      return;
    }
    wsServer.handleUpgrade(request, socket, head, ws => wsServer.emit('connection', ws));
  });

  function send(ws, message) {
    if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 262144) ws.send(JSON.stringify(message));
  }

  wsServer.on('connection', ws => {
    let room, id, publisher = false;
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => ws.terminate());
    ws.on('message', raw => {
      let msg;
      try { msg = JSON.parse(raw.toString()); } catch { ws.close(1007); return; }
      if (!msg || typeof msg !== 'object') return ws.close(1008);
      if (!room) {
        if (!['publish', 'watch'].includes(msg.type) || !/^[a-f0-9]{64}$/.test(msg.room) ||
            typeof msg.room !== 'string' || typeof msg.id !== 'string' || !/^[a-zA-Z0-9]{32,128}$/.test(msg.id)) return ws.close(1008);
        publisher = msg.type === 'publish';
        const existing = rooms.get(msg.room);
        if ((publisher && existing) || (!publisher && !existing)) return ws.close(1008);
        if (existing && (existing.viewers.size >= 64 || existing.viewers.has(msg.id) || existing.id === msg.id)) return ws.close(1008);
        id = msg.id;
        room = existing ?? { key: msg.room, id, host: ws, viewers: new Map() };
        if (publisher) rooms.set(room.key, room);
        else room.viewers.set(id, ws);
        send(ws, { type: 'ready', publisher: room.id });
        if (!publisher) send(room.host, { type: 'joined', id });
        return;
      }
      const allowed = publisher ? ['webrtc-offer', 'webrtc-ice-candidate'] :
        ['webrtc-request-offer', 'webrtc-answer', 'webrtc-ice-candidate'];
      if (!allowed.includes(msg.type)) return ws.close(1008);
      const peer = publisher ? room.viewers.get(msg.to) : room.host;
      if (peer) send(peer, { ...msg, from: id, to: publisher ? msg.to : room.id });
    });
    ws.on('close', () => {
      if (!room) return;
      if (publisher) {
        rooms.delete(room.key);
        for (const peer of room.viewers.values()) peer.close(1001, 'Broadcast ended');
      } else {
        room.viewers.delete(id);
        send(room.host, { type: 'left', id });
      }
    });
  });
  const heartbeat = setInterval(() => {
    for (const ws of wsServer.clients) {
      if (!ws.alive) ws.terminate();
      else { ws.alive = false; ws.ping(); }
    }
  }, 30000);
  heartbeat.unref();
  server.on('close', () => { clearInterval(heartbeat); wsServer.close(); });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createServer((_req, res) => res.writeHead(404).end());
  attachSignaling(server);
  server.listen(31004, '127.0.0.1');
}
