// node --test scripts/dev/readOnlyGuard.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isAllowedWhileReadOnly, isLocalTarget, readOnlyEnabled } from './readOnlyGuard.mjs';

test('reads, sign-in and quotes go through', () => {
  for (const [m, u] of [
    ['GET', '/api/available-cars?city=Marrakech'],
    ['GET', '/api/reservations/abc/voucher.pdf'],
    ['HEAD', '/uploads/car.jpg'],
    ['OPTIONS', '/api/reservations'],
    ['POST', '/api/client/auth/login'],
    ['POST', '/api/client/auth/google'],
    ['POST', '/api/reservations/quote'],
    ['POST', '/api/client/activities/65f0/quote?x=1'],
    ['POST', '/src/main.tsx'], // the app's own files are never proxied
  ]) {
    assert.equal(isAllowedWhileReadOnly(m, u), true, `${m} ${u}`);
  }
});

test('every write to the backend is refused', () => {
  for (const [m, u] of [
    ['POST', '/api/reservations'],
    ['POST', '/api/client/activity-reservations'],
    ['POST', '/api/payments/finalize'],
    ['PATCH', '/api/reservations/abc/client-cancel'],
    ['POST', '/api/conversations'],
    ['POST', '/api/conversations/abc/messages'],
    ['POST', '/api/conversations/abc/read'],
    ['POST', '/api/client/auth/register'],
    ['POST', '/api/client/auth/forgot-password'],
    ['POST', '/api/client/auth/profile/update'],
    ['POST', '/api/wishlist'],
    ['DELETE', '/api/ratings/abc'],
    ['POST', '/api/send-email'],
    ['POST', '/api/newsletter/add'],
    ['PUT', '/uploads/x'],
    ['POST', '/api/reservations/quote/extra'],
  ]) {
    assert.equal(isAllowedWhileReadOnly(m, u), false, `${m} ${u}`);
  }
});

test('the lock is on for a real backend unless turned off', () => {
  assert.equal(isLocalTarget('http://127.0.0.1:5055'), true);
  assert.equal(isLocalTarget('http://localhost:5055'), true);
  assert.equal(isLocalTarget('https://api.cardnd.com'), false);
  assert.equal(readOnlyEnabled('https://api.cardnd.com', undefined), true);
  assert.equal(readOnlyEnabled('https://api.cardnd.com', 'false'), false);
  assert.equal(readOnlyEnabled('http://127.0.0.1:5055', undefined), false);
  assert.equal(readOnlyEnabled('http://127.0.0.1:5055', 'true'), true);
});
