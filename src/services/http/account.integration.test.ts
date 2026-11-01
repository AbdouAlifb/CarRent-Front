/**
 * Account against the local backend: sign-in / sign-up / session / password reset, profile,
 * favourites, messages (REST), partner lead. Skipped unless LOCAL_API_URL is set.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Api } from '../api';
import { CLIENT, LOCAL_API_URL, asGuest, makeApi, must } from './__integration__/setup';

const BACKEND_DIR =
  [process.env.BACKEND_DIR, path.resolve(process.cwd(), '../CarRent-back'), path.resolve(process.cwd(), '../backend')].find(
    (d): d is string => !!d && fs.existsSync(path.join(d, 'package.json')),
  ) ?? '';
const DB_URL = process.env.DB_URL ?? 'mongodb://127.0.0.1:27017/cardnd_local?replicaSet=rs0&directConnection=true';
const CAN_READ_DB =
  BACKEND_DIR !== '' &&
  fs.existsSync(path.join(BACKEND_DIR, 'node_modules', 'mongoose')) && /127\.0\.0\.1|localhost/.test(DB_URL);

/** The 6-digit reset code the backend e-mails (read from the local database). */
async function resetCode(clientId: string): Promise<string> {
  const req = createRequire(path.join(BACKEND_DIR, 'package.json'));
  // The backend's own mongoose (CarRent-Web does not depend on it).
  interface Conn {
    collection(n: string): { findOne(q: object): Promise<{ verificationCode?: string } | null> };
    close(): Promise<void>;
  }
  const mongoose = req('mongoose') as {
    createConnection(url: string): { asPromise(): Promise<Conn> };
    Types: { ObjectId: new (id: string) => object };
  };
  const conn = await mongoose.createConnection(DB_URL).asPromise();
  try {
    const doc = await conn.collection('clienttokens').findOne({ clientId: new mongoose.Types.ObjectId(clientId) });
    return String(doc?.verificationCode ?? '');
  } finally {
    await conn.close();
  }
}

describe.skipIf(!LOCAL_API_URL)('account (local backend)', () => {
  let api: Api;
  beforeAll(() => {
    api = makeApi();
  });

  it('refuses a wrong password with a French message, signs in, keeps the legacy storage keys', async () => {
    await expect(api.auth.login(CLIENT.email, 'mauvais-mot-de-passe')).rejects.toMatchObject({
      code: 'unauthorized',
      message: 'E-mail ou mot de passe incorrect.',
    });
    expect(await api.auth.session()).toBeNull();
    const user = await api.auth.login(CLIENT.email, CLIENT.password);
    expect(user).toMatchObject({ email: CLIENT.email, name: 'Client Test' });
    expect(localStorage.getItem('jwt_token')).toMatch(/^ey/);
    expect(JSON.parse(localStorage.getItem('auth_client') ?? '{}')).toMatchObject({ clientId: user.id, _id: user.id });
    expect(await api.auth.session()).toMatchObject({ id: user.id });
  });

  it('treats an expired token as signed out', async () => {
    const fresh = makeApi();
    const payload = Buffer.from(JSON.stringify({ clientId: 'x', exp: Math.floor(Date.now() / 1000) - 60 })).toString(
      'base64url',
    );
    localStorage.setItem('jwt_token', `eyJhbGciOiJIUzI1NiJ9.${payload}.sig`);
    localStorage.setItem('auth_client', JSON.stringify({ clientId: 'x', clientname: 'Old' }));
    expect(await fresh.auth.session()).toBeNull();
    expect(localStorage.getItem('jwt_token')).toBeNull();
    await api.auth.login(CLIENT.email, CLIENT.password);
  });

  it('signs up a new client, refuses a duplicate, signs out', async () => {
    const other = makeApi();
    const email = `nouveau.${Date.now()}@example.com`;
    const u = await other.auth.register({ name: 'Nouveau Client', email, password: 'Motdepasse1', marketing: false });
    expect(u).toMatchObject({ email, name: 'Nouveau Client' });
    await expect(
      other.auth.register({ name: 'Bis', email, password: 'Motdepasse1', marketing: false }),
    ).rejects.toMatchObject({ code: 'invalid', message: 'Un compte existe déjà avec cet e-mail.' });
    await other.auth.logout();
    expect(await other.auth.session()).toBeNull();
    await expect(other.auth.google('')).rejects.toMatchObject({ code: 'unavailable' });
    await api.auth.login(CLIENT.email, CLIENT.password);
  });

  it.skipIf(!CAN_READ_DB)('resets a password with the e-mailed code', async () => {
    const other = makeApi();
    const email = `reset.${Date.now()}@example.com`;
    const u = await other.auth.register({ name: 'Reset Test', email, password: 'Ancien123A', marketing: false });
    await other.auth.logout();
    await other.auth.forgotPassword(email);
    await expect(other.auth.resetPassword('000000', 'Nouveau123A')).rejects.toMatchObject({ code: 'invalid' });
    await other.auth.resetPassword(await resetCode(u.id), 'Nouveau123A');
    expect(await other.auth.login(email, 'Nouveau123A')).toMatchObject({ email });
    // Unknown e-mail: same answer (no account enumeration).
    await other.auth.forgotPassword(`inconnu.${Date.now()}@example.com`);
    await api.auth.login(CLIENT.email, CLIENT.password);
  });

  it('updates the profile and reads the stats', async () => {
    const u = await api.profile.update({ name: 'Client Test', phone: '06 12 34 56 78' });
    expect(u).toMatchObject({ name: 'Client Test', phone: '+212612345678' });
    await expect(api.profile.update({ phone: '12' })).rejects.toMatchObject({ code: 'invalid' });
    const stats = await api.profile.stats();
    expect(stats.trips).toBeGreaterThanOrEqual(2);
    expect(stats.favourites).toBeGreaterThanOrEqual(0);
  });

  it('toggles favourites for a car, a bike and an experience', async () => {
    const cities = {
      city: 'Marrakech',
      start: '2027-01-10',
      end: '2027-01-12',
      pickupTime: '10:00',
      returnTime: '10:00',
      delivery: false,
    };
    const filters = { category: 'Toutes', transmission: 'all', freeDelivery: false, sort: 'price-asc' } as const;
    const car = must((await api.vehicles.search({ ...cities, kind: 'car' }, filters))[0]);
    const bike = must((await api.vehicles.search({ ...cities, kind: 'moto' }, filters))[0]);
    const exp = must(
      (await api.experiences.list({ city: 'Marrakech', date: null, category: 'Toutes', duration: '' }))[0],
    );
    const before = await api.favourites.ids();
    for (const id of [car.id, bike.id, exp.id]) {
      const on = await api.favourites.toggle(id);
      expect(on).toBe(!before.includes(id));
    }
    const ids = await api.favourites.ids();
    const list = await api.favourites.list();
    for (const id of [car.id, bike.id]) expect(list.vehicles.some((v) => v.id === id)).toBe(ids.includes(id));
    expect(list.experiences.some((e) => e.id === exp.id)).toBe(ids.includes(exp.id));
    const b = list.vehicles.find((v) => v.id === bike.id);
    if (b) expect(b).toMatchObject({ kind: 'moto', name: bike.name });
    // Back to the initial state.
    for (const id of [car.id, bike.id, exp.id]) await api.favourites.toggle(id);
    expect((await api.favourites.ids()).sort()).toEqual(before.sort());
    await asGuest(() => expect(api.favourites.toggle(car.id)).rejects.toMatchObject({ code: 'unauthorized' }));
  });

  it('lists conversations, answers the support bot, writes to the agency and marks read', async () => {
    const threads = await api.messages.threads();
    const support = threads.find((t) => t.kind === 'support');
    const agency = threads.find((t) => t.kind === 'agency');
    expect(support).toBeDefined();
    expect(agency?.name).toBe('Atlas Cars Marrakech');
    expect(agency?.messages.length).toBeGreaterThan(0);

    const sent = await api.messages.send(must(agency).id, 'Bonjour, je serai à l’heure.');
    expect(sent).toMatchObject({ from: 'me', text: 'Bonjour, je serai à l’heure.' });
    await api.messages.markRead(must(agency).id);

    // Free text in the support thread: handed to an agent through the bot's own path, then posted.
    const text = `Question test ${Date.now()}`;
    const msg = await api.messages.send(must(support).id, text);
    expect(msg.text).toBe(text);
    const after = await api.messages.threads();
    const s2 = after.find((t) => t.id === must(support).id);
    expect(s2?.messages.some((m) => m.text === text && m.from === 'me')).toBe(true);
    expect(s2?.messages.every((m) => typeof m.date === 'string')).toBe(true);
  });

  it('sends a partner lead (multipart) and refuses an experiences lead', async () => {
    const lead = {
      type: 'cars' as const,
      company: `Agence Test ${Date.now()}`,
      city: 'Marrakech',
      contactName: 'Karim Test',
      email: `lead.${Date.now()}@example.com`,
      phones: ['+212612345678', '+212712345678'],
      address: '12 rue de la Liberté, Guéliz',
      fleetSize: '12',
      zone: 'Guéliz',
    };
    await api.partner.submit(lead);
    await expect(api.partner.submit({ ...lead, type: 'activities' })).rejects.toMatchObject({ code: 'invalid' });
    await asGuest(() =>
      expect(api.partner.submit({ ...lead, email: `autre.${Date.now()}@example.com` })).rejects.toMatchObject({
        code: 'unauthorized',
      }),
    );
  });
});
