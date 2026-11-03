#!/usr/bin/env node
/*
 * Fixture of the results blackout state (API-VEH-5): a LOCAL platform blackout far in the future, from day +500 to
 * day +530 (local calendar days from today), where no other test or flow books or searches (they stay below day 230).
 *
 *   node e2e/blackout-fixture.cjs     → prints {"start":"yyyy-MM-dd","end":"yyyy-MM-dd"} (search inside: +505 → +508)
 *
 * It writes the backend's singleton AppParam `platform_blackout` (what the staff «blackout» action writes) and leaves
 * it in place, so parallel runs never take it away from each other; each run moves the window to today's +500…+530.
 * It refuses to replace an active blackout it did not write. Local only: refuses a DB_URL that is not localhost.
 */
require('../scripts/local-backend/no-dotenv.cjs');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const LOCAL = /^(localhost|127\.0\.0\.1|::1|\[::1\])$/;
const DB_URL =
  process.env.DB_URL || 'mongodb://127.0.0.1:27017/cardnd_local?replicaSet=rs0&directConnection=true';
const dbHost = /^mongodb:\/\/(?:[^@/]*@)?([^/:?,]+)/.exec(DB_URL)?.[1] ?? '';
if (!LOCAL.test(dbHost)) {
  console.error('blackout-fixture: DB_URL must point at localhost.');
  process.exit(1);
}
const BACKEND_DIR = [process.env.BACKEND_DIR, path.resolve(__dirname, '../../CarRent-back'), path.resolve(__dirname, '../../backend')].find(
  (d) => d && fs.existsSync(path.join(d, 'models', 'AppParam.js')),
);
if (!BACKEND_DIR) {
  console.error('blackout-fixture: backend folder not found (set BACKEND_DIR).');
  process.exit(1);
}
const breq = Module.createRequire(path.join(BACKEND_DIR, 'package.json'));
const mongoose = breq('mongoose');
const AppParam = breq('./models/AppParam');

/** Marks the blackout this fixture owns (shown only in the staff tools). */
const REASON = 'Test local (e2e/blackout-fixture.cjs)';
const FROM_DAY = 500;
const TO_DAY = 530;

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayFromToday = (n) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d;
};

async function main() {
  await mongoose.connect(DB_URL);
  try {
    const existing = await AppParam.findOne({ key: 'platform_blackout' }).lean();
    if (existing?.value?.active && existing.value.reason !== REASON) {
      throw new Error('an active platform blackout already exists (not this fixture’s): left untouched');
    }
    const start = dayFromToday(FROM_DAY);
    const end = dayFromToday(TO_DAY);
    end.setHours(23, 59, 59, 0);
    await AppParam.findOneAndUpdate(
      { key: 'platform_blackout' },
      {
        $set: {
          value: {
            active: true,
            startDate: start,
            endDate: end,
            reason: REASON,
            activatedBy: null,
            activatedAt: new Date(),
            deactivatedBy: null,
            deactivatedAt: null,
          },
        },
      },
      { upsert: true, new: true },
    );
    console.log(JSON.stringify({ start: ymd(start), end: ymd(end) }));
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((e) => {
  console.error(`blackout-fixture: ${e.message}`);
  process.exit(1);
});
