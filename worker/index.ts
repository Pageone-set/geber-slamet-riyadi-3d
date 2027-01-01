import { sanitizeRoomCode } from '../src/shared/protocol';
import { RaceRoom, type Env } from './raceRoom';

export { RaceRoom };

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, service: 'geber-road-race' });
    }

    if (url.pathname.startsWith('/ws/room/')) {
      const rawCode = url.pathname.slice('/ws/room/'.length);
      const code = sanitizeRoomCode(rawCode);
      if (code.length !== 4) {
        return new Response('Kode room harus 4 karakter A-Z/0-9.', { status: 400 });
      }
      const stub = env.RACE_ROOM.getByName(code);
      return stub.fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
};
