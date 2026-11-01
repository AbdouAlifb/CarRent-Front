#!/usr/bin/env node
/*
 * Fixtures of the platform flows (P7, P8, P11): a dedicated LOCAL client with a clean chat (its support
 * conversations archived, marketing consent unanswered) and a LOCAL support agent whose token posts the
 * agent's replies, typing and resolution the browser must receive live.
 *
 *   node e2e/platform-fixtures.cjs     → prints {"email","password","clientId","clientToken","agentId","agentToken"}
 *
 * Local only: refuses a DB_URL / LOCAL_API_URL that is not localhost. Idempotent.
 */
require('../scripts/local-backend/no-dotenv.cjs');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const LOCAL = /^(localhost|127\.0\.0\.1|::1|\[::1\])$/;
const DB_URL =
  process.env.DB_URL || 'mongodb://127.0.0.1:27017/cardnd_local?replicaSet=rs0&directConnection=true';
const API = (process.env.LOCAL_API_URL || 'http://127.0.0.1:5055').replace(/\/$/, '');
const JWT_SECRET = process.env.JWT_SECRET || 'local-dev-jwt-secret';
const dbHost = /^mongodb:\/\/(?:[^@/]*@)?([^/:?,]+)/.exec(DB_URL)?.[1] ?? '';
if (!LOCAL.test(dbHost) || !LOCAL.test(new URL(API).hostname)) {
  console.error('platform-fixtures: DB_URL and LOCAL_API_URL must point at localhost.');
  process.exit(1);
}
const BACKEND_DIR = [process.env.BACKEND_DIR, path.resolve(__dirname, '../../CarRent-back'), path.resolve(__dirname, '../../backend')].find(
  (d) => d && fs.existsSync(path.join(d, 'models', 'conversation.js')),
);
if (!BACKEND_DIR) {
  console.error('platform-fixtures: backend folder not found (set BACKEND_DIR).');
  process.exit(1);
}
const breq = Module.createRequire(path.join(BACKEND_DIR, 'package.json'));
const mongoose = breq('mongoose');
const jwt = breq('jsonwebtoken');
const model = (p) => breq(`./models/${p}`);

const EMAIL = 'p8.platform@cardnd.test';
const PASSWORD = 'Flows12345';
const AGENT = { email: 'support.e2e@cardnd.test', username: 'Agent Test' };

async function http(method, url, body, token) {
  const res = await fetch(`${API}${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* empty */
  }
  return { status: res.status, body: json };
}

async function main() {
  await mongoose.connect(DB_URL);
  const Client = model('client');
  const User = model('user');
  const Conversation = model('conversation');

  const reg = await http('POST', '/api/client/auth/register', {
    clientname: 'Plateforme Test',
    email: EMAIL,
    password: PASSWORD,
    marketingConsent: false,
  });
  if (reg.status !== 201 && reg.status !== 409) throw new Error(`register: HTTP ${reg.status}`);
  const client = await Client.findOne({ email: EMAIL });
  if (!client) throw new Error('client not found after register');
  await Client.updateOne({ _id: client._id }, { $set: { marketingConsent: false } });
  // A clean chat: earlier support conversations are archived (they stay in the database).
  await Conversation.updateMany(
    { 'participants.participant': client._id, channel: { $ne: 'agency' } },
    { $set: { status: 'archived' } },
  );
  const login = await http('POST', '/api/client/auth/login', { email: EMAIL, password: PASSWORD });
  if (login.status !== 200) throw new Error(`login: HTTP ${login.status}`);

  let agent = await User.findOne({ email: AGENT.email });
  if (!agent) {
    agent = await User.create({ ...AGENT, password: 'Agent12345!', role: 'support_agent' });
  } else if (agent.role !== 'support_agent') {
    await User.updateOne({ _id: agent._id }, { $set: { role: 'support_agent' } });
  }
  const agentToken = jwt.sign({ userId: String(agent._id), role: 'support_agent' }, JWT_SECRET, { expiresIn: '2h' });

  console.log(
    JSON.stringify({
      email: EMAIL,
      password: PASSWORD,
      clientId: String(client._id),
      clientToken: login.body.token,
      client: login.body.client,
      agentId: String(agent._id),
      agentToken,
    }),
  );
}

main()
  .catch((e) => {
    console.error(`platform-fixtures: ${e.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
