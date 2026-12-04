import type { StreamEvent, WebRTCSignal } from './streaming';

export type SendSignal = (signal: WebRTCSignal) => Promise<void>;

export interface DashboardSignaling {
  send: SendSignal;
  close(): void;
}

// A dashboard host can rendezvous peers even when public iroh discovery is unreachable.
// Only send a digest of the shared ticket to the server.
export async function openDashboardSignaling(
  role: 'publish' | 'watch', ticket: string, id: string,
  onSignal: (signal: WebRTCSignal, reply: SendSignal) => Promise<void>,
  onNeighbor: (event: StreamEvent) => void,
): Promise<DashboardSignaling | null> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ticket));
  const room = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  const url = new URL('/stream-signaling', location.href);
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const socket = new WebSocket(url);
  const send: SendSignal = async signal => socket.send(JSON.stringify(signal));
  return new Promise(resolve => {
    const timer = setTimeout(() => { socket.close(); resolve(null); }, 3000);
    let publisher: string | undefined;
    socket.onopen = () => socket.send(JSON.stringify({ type: role, id, room }));
    socket.onclose = () => {
      clearTimeout(timer);
      if (publisher && role === 'watch') onNeighbor({ type: 'neighborDown', endpointId: publisher });
      resolve(null);
    };
    socket.onmessage = event => {
      const message = JSON.parse(event.data);
      switch (message.type) {
        case 'ready':
          clearTimeout(timer);
          publisher = message.publisher;
          if (role === 'watch') onNeighbor({ type: 'neighborUp', endpointId: publisher });
          resolve({ send, close: () => { socket.onmessage = null; socket.onclose = null; socket.close(); } });
          break;
        case 'joined':
        case 'left':
          onNeighbor({ type: message.type === 'joined' ? 'neighborUp' : 'neighborDown', endpointId: message.id });
          break;
        default:
          onSignal(message, send).catch(error => console.warn('[WebRTC] Signaling failed', error));
      }
    };
  });
}
