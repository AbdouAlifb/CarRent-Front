/**
 * The http client's session rules (CK-02, AU-02, F-26): an expired token is never sent and never turned into
 * a guest call, a 401 to a request that carried the token ends the session (not on the auth endpoints), and
 * the voucher download (`blob`) follows the same rules. Scripted fetch, the real session module.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHttpClient } from './client';
import { expireSession, onSessionExpired, readToken, saveSession, sessionEnded, signOut } from './session';

const jwt = (exp: number) => `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ clientId: 'c1', exp })).replace(/=+$/, '')}.sig`;
const now = () => Math.floor(Date.now() / 1000);
const LIVE = jwt(now() + 3600);
const EXPIRED = jwt(now() - 60);

interface Call {
  method: string;
  path: string;
  auth: string | undefined;
}

function setup(answer: (c: Call) => Response = () => Response.json({ success: true })) {
  const calls: Call[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const call = { method: init?.method ?? 'GET', path: url.pathname, auth: headers.Authorization };
    calls.push(call);
    return answer(call);
  }) as typeof fetch;
  const http = createHttpClient({
    baseUrl: 'http://127.0.0.1:5055',
    getToken: readToken,
    sessionEnded,
    onUnauthorized: expireSession,
    fetchImpl,
  });
  return { http, calls };
}

function signIn(token: string) {
  saveSession(token, { clientId: 'c1', clientname: 'Client Test' });
  localStorage.setItem('client', '{"legacy":"pii"}');
}

describe('http client and the session', () => {
  let notices = 0;
  let off: () => void = () => {};
  beforeEach(() => {
    localStorage.clear();
    signOut();
    notices = 0;
    off = onSessionExpired(() => {
      notices += 1;
    });
  });
  afterEach(() => off());

  it('a live token is sent as Bearer', async () => {
    signIn(LIVE);
    const { http, calls } = setup();
    await http.get('/api/stats/client/reservations', { auth: 'required' });
    expect(calls).toEqual([{ method: 'GET', path: '/api/stats/client/reservations', auth: `Bearer ${LIVE}` }]);
    expect(notices).toBe(0);
  });

  it('CK-02: an expired token before the booking POST (optional auth) ends the session; nothing is sent', async () => {
    signIn(EXPIRED);
    const { http, calls } = setup();
    await expect(http.raw('POST', '/api/reservations', { form: new FormData() })).rejects.toMatchObject({
      code: 'unauthorized',
      message: 'Votre session a expiré. Veuillez vous reconnecter.',
      details: { status: 401, serverCode: 'SESSION_EXPIRED' },
    });
    expect(calls).toHaveLength(0);
    expect(notices).toBe(1);
    expect(localStorage.getItem('jwt_token')).toBeNull();
    expect(localStorage.getItem('auth_client')).toBeNull();
    expect(localStorage.getItem('client')).toBeNull();
  });

  it('an expired token before an authed read: refused too, with the same notice', async () => {
    signIn(EXPIRED);
    const { http, calls } = setup();
    await expect(http.get('/api/wishlist', { auth: 'required' })).rejects.toMatchObject({
      details: { serverCode: 'SESSION_EXPIRED' },
    });
    expect(calls).toHaveLength(0);
    expect(notices).toBe(1);
  });

  it('once the session ended, a call made as the user never goes out as a guest’s, until a new sign-in', async () => {
    signIn(EXPIRED);
    const { http, calls } = setup();
    readToken(); // e.g. the quote found the expired token first
    await expect(http.raw('POST', '/api/reservations', { form: new FormData() })).rejects.toMatchObject({
      details: { serverCode: 'SESSION_EXPIRED' },
    });
    await expect(http.get('/api/stats/client/reservations', { auth: 'required' })).rejects.toMatchObject({
      details: { serverCode: 'SESSION_EXPIRED' },
    });
    // Public calls still work (browsing as a guest).
    await http.get('/api/categories', { auth: 'none' });
    expect(calls.map((c) => c.path)).toEqual(['/api/categories']);
    expect(notices).toBe(1);

    signIn(LIVE);
    await http.raw('POST', '/api/reservations', { form: new FormData() });
    expect(calls.at(-1)).toMatchObject({ path: '/api/reservations', auth: `Bearer ${LIVE}` });
  });

  it('a guest who never signed in still books as a guest (the API allows it)', async () => {
    const { http, calls } = setup();
    await http.raw('POST', '/api/reservations', { form: new FormData() });
    expect(calls).toEqual([{ method: 'POST', path: '/api/reservations', auth: undefined }]);
    expect(notices).toBe(0);
  });

  it('after a sign-out, nothing counts as expired', async () => {
    signIn(EXPIRED);
    readToken();
    signOut();
    const { http, calls } = setup();
    await http.raw('POST', '/api/reservations', { form: new FormData() });
    expect(calls).toHaveLength(1);
    await expect(http.get('/api/wishlist', { auth: 'required' })).rejects.toMatchObject({
      code: 'unauthorized',
      message: 'Connectez-vous pour continuer.',
    });
  });

  it('AU-02: a 401 to a request that carried the token ends the session (cleared, told once)', async () => {
    signIn(LIVE);
    const { http } = setup(() => Response.json({ error: 'Invalid token' }, { status: 401 }));
    await Promise.all([
      expect(http.get('/api/stats/client/reservations', { auth: 'required' })).rejects.toMatchObject({
        code: 'unauthorized',
      }),
      expect(http.get('/api/wishlist', { auth: 'required' })).rejects.toMatchObject({ code: 'unauthorized' }),
    ]);
    expect(notices).toBe(1);
    expect(localStorage.getItem('jwt_token')).toBeNull();
    expect(localStorage.getItem('client')).toBeNull();
    expect(sessionEnded()).toBe(true);
  });

  it('a 401 on an auth endpoint is «wrong credentials», not an expiry', async () => {
    signIn(LIVE);
    const { http } = setup(() => Response.json({ code: 'INVALID_CREDENTIALS' }, { status: 401 }));
    await expect(http.post('/api/client/auth/login', { auth: 'none', json: {} })).rejects.toMatchObject({
      code: 'unauthorized',
    });
    // Even if a token were sent to one (markers of the old site's `isAuthEndpoint`).
    await expect(http.post('/api/client/auth/login', { auth: 'optional', json: {} })).rejects.toMatchObject({
      code: 'unauthorized',
    });
    expect(notices).toBe(0);
    expect(localStorage.getItem('jwt_token')).toBe(LIVE);
  });

  it('a 401 without a stored token (a guest on a protected endpoint) clears nothing', async () => {
    localStorage.setItem('cardnd.lang', '"fr"');
    const { http } = setup(() => Response.json({ error: 'No token provided' }, { status: 401 }));
    await expect(http.post('/api/reservations/quote', { auth: 'optional', json: {} })).rejects.toMatchObject({
      code: 'unauthorized',
    });
    expect(notices).toBe(0);
    expect(localStorage.getItem('cardnd.lang')).toBe('"fr"');
  });

  it('the voucher download follows the same rules: bytes, a 401 ending the session, an expired token not sent', async () => {
    signIn(LIVE);
    const ok = setup(() => new Response('%PDF-1.4', { status: 200 }));
    const file = await ok.http.blob('/api/reservations/r1/voucher.pdf', { auth: 'required' });
    expect(file.status).toBe(200);
    expect(await file.blob?.text()).toBe('%PDF-1.4');
    expect(ok.calls[0]?.auth).toBe(`Bearer ${LIVE}`);

    const refused = setup(() => Response.json({ error: 'Token expired' }, { status: 401 }));
    expect(await refused.http.blob('/api/reservations/r1/voucher.pdf', { auth: 'required' })).toEqual({
      status: 401,
      blob: null,
    });
    expect(notices).toBe(1);
    expect(localStorage.getItem('jwt_token')).toBeNull();

    signOut();
    signIn(EXPIRED);
    const late = setup();
    await expect(late.http.blob('/api/reservations/r1/voucher.pdf', { auth: 'required' })).rejects.toMatchObject({
      details: { serverCode: 'SESSION_EXPIRED' },
    });
    expect(late.calls).toHaveLength(0);
    expect(notices).toBe(2);
  });
});

describe('the local read-only lock (scripts/dev/readOnlyGuard.mjs)', () => {
  it('reads as «read-only», not as a sign-in or access problem, and keeps the session', async () => {
    signIn(LIVE);
    const { http } = setup(() =>
      Response.json({ message: 'Mode lecture seule…', code: 'READ_ONLY' }, { status: 403 }),
    );
    const err = await http
      .post('/api/reservations', { json: {}, auth: 'required', messages: { unauthorized: 'Connectez-vous' } })
      .catch((e: unknown) => e);
    expect(err).toMatchObject({ code: 'invalid', details: { status: 403, serverCode: 'READ_ONLY' } });
    expect((err as Error).message).toMatch(/^Mode lecture seule/);
    expect(readToken()).toBe(LIVE);
  });
});
