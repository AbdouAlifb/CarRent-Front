#!/usr/bin/env node
/*
 * Fixtures of the account flows (P5, P13): a dedicated LOCAL client with its own bookings, so the trip actions
 * (cancel, extend, rate, carts) and «Mes avis» are tested without touching the shared demo account
 * (client@cardnd.test) other flows rely on.
 *
 *   node e2e/account-fixtures.cjs [email]     → prints {"email","password","clientId","ids":{…}}
 *   node e2e/account-fixtures.cjs [email] --clean   → removes the client's fixture bookings and reviews
 *   --shift=N   moves the future bookings N days later (one shift per fixture client)
 *   --partner=approved|none   only sets the client's partner status (the approval is a staff action)
 *
 * Local only: refuses a DB_URL / LOCAL_API_URL that is not localhost. Idempotent: every run replaces the
 * client's fixture bookings (marker firstName «P5Fixture») with fresh ones.
 */
require('../scripts/local-backend/no-dotenv.cjs');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const LOCAL = /^(localhost|127\.0\.0\.1|::1|\[::1\])$/;
const DB_URL =
  process.env.DB_URL || 'mongodb://127.0.0.1:27017/cardnd_local?replicaSet=rs0&directConnection=true';
const API = (process.env.LOCAL_API_URL || 'http://127.0.0.1:5055').replace(/\/$/, '');
const dbHost = /^mongodb:\/\/(?:[^@/]*@)?([^/:?,]+)/.exec(DB_URL)?.[1] ?? '';
if (!LOCAL.test(dbHost) || !LOCAL.test(new URL(API).hostname)) {
  console.error('account-fixtures: DB_URL and LOCAL_API_URL must point at localhost.');
  process.exit(1);
}
const BACKEND_DIR = [process.env.BACKEND_DIR, path.resolve(__dirname, '../../CarRent-back'), path.resolve(__dirname, '../../backend')].find(
  (d) => d && fs.existsSync(path.join(d, 'models', 'Reservation.js')),
);
if (!BACKEND_DIR) {
  console.error('account-fixtures: backend folder not found (set BACKEND_DIR).');
  process.exit(1);
}
const breq = Module.createRequire(path.join(BACKEND_DIR, 'package.json'));
const mongoose = breq('mongoose');
const model = (p) => breq(`./models/${p}`);

const EMAIL = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'p5.flows@cardnd.test';
const PASSWORD = 'Flows12345';
const MARKER = 'P5Fixture';
const CLEAN = process.argv.includes('--clean');
/** Days added to the future bookings, so two fixture clients never hold the same car on the same days. */
const SHIFT = Number(process.argv.find((a) => a.startsWith('--shift='))?.slice(8)) || 0;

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

/** Local calendar day `n` days from today, and the reservation timestamp the backend stores (UTC wall time). */
function ymd(n) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + n);
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const stamp = (day, time) => new Date(`${day}T${time}:00.000Z`);

async function main() {
  await mongoose.connect(DB_URL);
  const Reservation = model('Reservation');
  const Rating = model('Rating');
  const Car = model('car');
  const Agency = model('agency');
  const Client = model('client');

  const reg = await http('POST', '/api/client/auth/register', {
    clientname: 'Flows Test',
    email: EMAIL,
    password: PASSWORD,
    marketingConsent: false,
  });
  if (reg.status !== 201 && reg.status !== 409) throw new Error(`register: HTTP ${reg.status}`);
  const client = await Client.findOne({ email: EMAIL });
  if (!client) throw new Error('client not found after register');
  const clientId = client._id;

  const partner = process.argv.find((a) => a.startsWith('--partner='))?.slice(10);
  if (partner) {
    await Client.updateOne({ _id: clientId }, { $set: { partnerStatus: partner } });
    console.log(JSON.stringify({ email: EMAIL, partnerStatus: partner }));
    return;
  }

  await Reservation.deleteMany({ client: clientId, firstName: MARKER });
  await model('ActivityReservation').deleteMany({ client: clientId, firstName: MARKER });
  await Rating.deleteMany({ clientId });
  if (CLEAN) {
    await Client.updateOne({ _id: clientId }, { $set: { partnerStatus: 'none' } });
    console.log(JSON.stringify({ email: EMAIL, cleaned: true }));
    return;
  }
  // A clean profile for the edit flow.
  await Client.updateOne(
    { _id: clientId },
    { $set: { clientname: 'Flows Test', phoneNumber: '+212612345678', partnerStatus: 'none', bio: null, dateOfBirth: null, profilePicture: null } },
  );

  const car = async (name) => {
    const c = await Car.findOne({ name });
    if (!c) throw new Error(`seeded car ${name} missing: run npm run seed:local`);
    return c;
  };
  const atlas = await Agency.findOne({ agencyName: 'Atlas Cars Marrakech' });
  const base = {
    client: clientId,
    email: EMAIL,
    firstName: MARKER,
    lastName: 'Flows',
    phoneNumber: '+212612345678',
    country: 'Maroc',
    city: 'Marrakech',
    driverLicenceAge: '5_years_plus',
    rentalType: 'pickup',
    sameReturnLocation: true,
    termsAccepted: true,
    vehicleType: 'car',
    supplyType: 'car',
    source: 'web',
    paymentMethod: 'online_payment',
    deliveryFee: 0,
  };
  const money = (total) => {
    const agencyRevenue = Math.round(total / 1.15);
    return { totalPrice: total, platformFee: total - agencyRevenue, agencyRevenue };
  };
  const make = async (carName, from, to, time, extra) => {
    const c = await car(carName);
    const start = ymd(from);
    const end = ymd(to);
    const doc = await Reservation.create({
      ...base,
      car: c._id,
      startDate: stamp(start, time),
      returnDate: stamp(end, time),
      pickupTime: time,
      returnTime: time,
      ...extra,
    });
    return String(doc._id);
  };
  const confirmed = (code, total) => ({
    ...money(total),
    status: 'confirmed',
    confirmedAt: new Date(),
    confirmedAgencyId: atlas?._id,
    primaryAgencyId: atlas?._id,
    voucher: { code, pin: '135790', qrToken: 'fixture', issuedAt: new Date() },
    payment: { provider: 'stripe', status: 'succeeded', amount: total, currency: 'mad', paidAt: new Date() },
  });

  const ids = {
    // Cancel with the server preview (50 days ahead: full refund tier).
    cancel: await make('SEED-renault-clio', 50 + SHIFT, 54 + SHIFT, '10:00', confirmed('CDN-P5C01', 1196)),
    // Extension request.
    extend: await make('SEED-dacia-jogger', 60 + SHIFT, 63 + SHIFT, '10:00', confirmed('CDN-P5E01', 1209)),
    // Pickup tomorrow: the 24/48 h questions.
    soon: await make('SEED-peugeot-208', 1, 3, '23:30', confirmed('CDN-P5S01', 690)),
    // Finished, to rate (vehicle not rated by this client).
    done: await make('SEED-fiat-500', -20, -17, '10:00', {
      ...confirmed('CDN-P5D01', 1380),
      status: 'completed',
      completedAt: new Date(),
    }),
    // Carts: one payable, one whose dates have passed.
    cart: await make('SEED-volkswagen-golf-8-r-line', 70 + SHIFT, 72 + SHIFT, '10:00', {
      ...money(1496),
      status: 'abandoned',
      payment: { provider: 'stripe', status: 'canceled', amount: 1496, currency: 'mad' },
    }),
    pastCart: await make('SEED-dacia-sandero-stepway', -3, -1, '10:00', {
      ...money(690),
      status: 'abandoned',
      payment: { provider: 'stripe', status: 'canceled', amount: 690, currency: 'mad' },
    }),
  };
  // TR-09: two experience trips on a seeded Marrakech activity (Ourika; not shifted: seats are not taken and the
  // seeded departures cover 90 days): one held on the card
  // (`requires_capture`, the provider has not confirmed), one charged in euros (`succeeded`, stamped amount).
  const Activity = model('Activity');
  const ActivitySlot = model('ActivitySlot');
  const ourika = await Activity.findOne({ city: 'Marrakech', title: /Ourika/ }).lean();
  if (!ourika) throw new Error('seeded Ourika experience missing: run npm run seed:local');
  const slotOn = async (n) => {
    const from = new Date(`${ymd(n)}T00:00:00.000Z`);
    const slot = await ActivitySlot.findOne({ activityId: ourika._id, status: 'open', date: { $gte: from } }).sort({ date: 1 }).lean();
    if (!slot) throw new Error('no open Ourika departure: run npm run seed:local');
    return slot;
  };
  const option = ourika.options?.find((o) => o.isDefault) ?? ourika.options?.[0];
  const experience = async (n, extra) => {
    const slot = await slotOn(n);
    const doc = await model('ActivityReservation').create({
      activity: ourika._id,
      activitySlot: slot._id,
      confirmedAgencyId: ourika.agencyId,
      client: clientId,
      firstName: MARKER,
      lastName: 'Flows',
      email: EMAIL,
      phoneNumber: '+212612345678',
      paymentMethod: 'online_payment',
      activityDetails: {
        slotDate: slot.date,
        slotStartTime: slot.startTime,
        slotEndTime: slot.endTime,
        participantCount: { adults: 2, children: 0, infants: 0 },
        selectedOptionId: option?._id,
        selectedOptionName: option?.title || option?.name,
        cancellationTerms: { policy: 'flexible' },
      },
      totalPrice: 280,
      platformFee: 37,
      agencyRevenue: 243,
      ...extra,
    });
    return String(doc._id);
  };
  ids.experienceHeld = await experience(45, {
    status: 'pending',
    payment: { provider: 'stripe', status: 'requires_capture', amount: 280, currency: 'mad', authorizedAt: new Date() },
  });
  ids.experiencePaid = await experience(55, {
    status: 'confirmed',
    voucher: { code: 'CRD-EX-P5PAID1', pin: '246813', qrToken: 'fixture', issuedAt: new Date() },
    payment: { provider: 'stripe', status: 'succeeded', amount: 26.2, currency: 'eur', fxRate: 0.0936, capturedAt: new Date() },
  });
  // A review written earlier (on a vehicle with no fixture trip): «Mes avis» lists it and deletes it.
  const tucson = await car('SEED-hyundai-tucson');
  const review = await Rating.create({
    carId: tucson._id,
    clientId,
    service: 5,
    carCondition: 4,
    valueForMoney: 5,
    carPerformance: 4,
    cleanliness: 5,
    averageRating: 4.6,
    comment: 'Agence ponctuelle, véhicule propre. Je recommande.',
  });
  ids.review = String(review._id);
  console.log(JSON.stringify({ email: EMAIL, password: PASSWORD, clientId: String(clientId), ids }));
}

main()
  .then(() => mongoose.disconnect())
  .then(() => process.exit(0))
  .catch((e) => {
    console.error('account-fixtures failed:', e.message);
    process.exit(1);
  });
