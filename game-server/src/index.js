// 우리 반 게임 서버 — 한 반 = 한 방(Durable Object)
// 칠판(board)과 학생 폰(phone)이 웹소켓으로 이어져요.
//
// 폰 → 서버  {t:'s', d}   내 상태(위치 등). 모아서 0.1초마다 모두에게 보내요.
//           {t:'ev', d}  칠판에게만 보내는 일(도착, 점수 등)
// 칠판 → 서버 {t:'g', d}   게임 상태(어떤 게임, 시작·끝 등). 모든 폰에 바로 보내요.
//           {t:'to', id, d}  폰 하나에게만
//           {t:'kick', id}   한 명 내보내기
// 서버 → 모두 {t:'hi', you, g, list}  들어왔을 때
//           {t:'snap', p:{id:[n,c,d]}}  모두의 상태
//           {t:'g', d}  게임 상태
//           {t:'list', list}  들어온 사람 목록(칠판·폰 모두)
// 서버 → 칠판 {t:'ev', id, d}

import { DurableObject } from 'cloudflare:workers';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const m = url.pathname.match(/^\/room\/([A-Za-z0-9]{4,12})$/);
    if (!m) {
      return new Response(JSON.stringify({ ok: true, name: 'class-games' }), {
        headers: { 'content-type': 'application/json', ...CORS },
      });
    }
    const code = m[1].toUpperCase();
    const stub = env.ROOM.get(env.ROOM.idFromName(code));
    return stub.fetch(req);
  },
};

const MAX_PLAYERS = 60;
const SNAP_MS = 100;

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx;
    this.st = new Map();       // id -> 마지막 상태 (메모리만, 잠들면 사라져도 괜찮아요)
    this.dirty = false;
    this.lastSnap = 0;
    this.game = null;          // 칠판이 보낸 마지막 게임 상태
    this.ctx.blockConcurrencyWhile(async () => {
      this.game = (await this.ctx.storage.get('game')) || null;
    });
    // 핑에 서버가 바로 답해서, 잠든 방을 깨우지 않아요.
    try {
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
    } catch (e) {}
  }

  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') {
      return new Response(JSON.stringify({ ok: true, n: this.phones().length }), {
        headers: { 'content-type': 'application/json', ...CORS },
      });
    }
    const url = new URL(req.url);
    const role = url.searchParams.get('role') === 'board' ? 'board' : 'phone';
    if (role === 'phone' && this.phones().length >= MAX_PLAYERS) {
      return new Response('full', { status: 429 });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    let id = clean(url.searchParams.get('id'), 16);
    if (!id || id === 'board' || id === 'phone' || id === '_b') id = 'p' + Math.random().toString(36).slice(2, 10);
    const info = {
      role,
      id,
      n: clean(url.searchParams.get('n'), 10) || '친구',
      c: Math.max(0, Math.min(15, parseInt(url.searchParams.get('c') || '0', 10) || 0)),
    };
    // 같은 아이디로 다시 들어오면 예전 연결은 닫아요(새로고침).
    for (const ws of this.ctx.getWebSockets(id)) {
      try { ws.close(4000, 'again'); } catch (e) {}
    }
    this.ctx.acceptWebSocket(server, [role, id]);
    server.serializeAttachment(info);
    server.send(JSON.stringify({ t: 'hi', you: id, g: this.game, list: this.list() }));
    this.sendList();
    return new Response(null, { status: 101, webSocket: client });
  }

  phones() {
    return this.ctx.getWebSockets('phone');
  }

  list() {
    const out = [];
    for (const ws of this.phones()) {
      const a = ws.deserializeAttachment();
      if (a && ws.readyState === 1) out.push([a.id, a.n, a.c]);
    }
    return out;
  }

  sendList() {
    this.all({ t: 'list', list: this.list() });
  }

  all(msg, tag) {
    const s = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets(tag)) {
      try { ws.send(s); } catch (e) {}
    }
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 8000) return;
    let m;
    try { m = JSON.parse(raw); } catch (e) { return; }
    const a = ws.deserializeAttachment() || {};
    if (m.t === 'ping') { ws.send('{"t":"pong"}'); return; }

    if (a.role === 'phone') {
      if (m.t === 's') {
        this.st.set(a.id, [a.n, a.c, m.d]);
        this.dirty = true;
        this.flush();
      } else if (m.t === 'ev') {
        this.all({ t: 'ev', id: a.id, n: a.n, c: a.c, d: m.d }, 'board');
      }
      return;
    }

    // 칠판
    if (m.t === 'g') {
      this.game = m.d || null;
      if (m.reset) this.st.clear();
      this.all({ t: 'g', d: this.game }, 'phone');
      await this.ctx.storage.put('game', this.game);
    } else if (m.t === 'to') {
      const s = JSON.stringify({ t: 'to', d: m.d });
      for (const p of this.ctx.getWebSockets(clean(m.id, 16))) {
        try { p.send(s); } catch (e) {}
      }
    } else if (m.t === 'kick') {
      for (const p of this.ctx.getWebSockets(clean(m.id, 16))) {
        try { p.close(4001, 'kick'); } catch (e) {}
      }
      this.st.delete(m.id);
    } else if (m.t === 's') {
      // 칠판도 상태를 올릴 수 있어요(봇, 보스 위치 등)
      this.st.set('_b', ['칠판', 0, m.d]);
      this.dirty = true;
      this.flush();
    }
  }

  flush() {
    const now = Date.now();
    if (!this.dirty) return;
    if (now - this.lastSnap < SNAP_MS) {
      if (!this.timer) {
        this.timer = setTimeout(() => { this.timer = null; this.flush(); }, SNAP_MS - (now - this.lastSnap));
      }
      return;
    }
    this.lastSnap = now;
    this.dirty = false;
    const p = {};
    for (const [id, v] of this.st) p[id] = v;
    this.all({ t: 'snap', p });
  }

  async webSocketClose(ws) {
    const a = ws.deserializeAttachment() || {};
    const again = this.ctx.getWebSockets(a.id).some((w) => w !== ws && w.readyState === 1);
    if (a.role === 'phone' && !again) {
      this.st.delete(a.id);
      this.all({ t: 'ev', id: a.id, n: a.n, c: a.c, d: { leave: 1 } }, 'board');
    }
    this.sendList();
  }

  async webSocketError(ws) {
    return this.webSocketClose(ws);
  }
}

function clean(s, max) {
  return String(s || '').replace(/[<>"'`\\]/g, '').trim().slice(0, max);
}
