#!/usr/bin/env node
/**
 * Seeds a LOCAL Cardnd backend with realistic data for the new storefront (CarRent-Web).
 *
 *   node scripts/local-backend/seed.cjs            (from CarRent-Web, backend running on :5055)
 *   npm run seed:local
 *
 * Environment:
 *   DB_URL        MongoDB URL of the LOCAL database (must point at localhost;
 *                 default mongodb://127.0.0.1:27017/cardnd_local?replicaSet=rs0&directConnection=true)
 *   LOCAL_API_URL backend base URL used to register the client account (default http://127.0.0.1:5055)
 *   BACKEND_DIR   path of CarRent-back (default: CarRent-back, or backend, next to CarRent-Web)
 *
 * Idempotent: every document is upserted on a natural key (agency e-mail, brand + model + city,
 * category name, AppParam key…) or a fixed id, so running it twice leaves the same database.
 *
 * Safety: refuses any DB_URL / LOCAL_API_URL whose host is not localhost, and loads the
 * backend models with dotenv disabled (no-dotenv.cjs), so CarRent-back/.env is never read.
 */
'use strict';

require('./no-dotenv.cjs');

const fs = require('fs');
const path = require('path');
const Module = require('module');

/* ── Guards ─────────────────────────────────────────────────────────────── */

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]', '0.0.0.0']);

function assertLocalMongo(url) {
  const m = /^mongodb(?:\+srv)?:\/\/(?:[^@/]*@)?([^/?]+)/i.exec(String(url || ''));
  if (!m) throw new Error(`DB_URL is missing or not a MongoDB URL: ${url ? '(set)' : '(empty)'}`);
  if (/^mongodb\+srv:/i.test(url)) throw new Error('Refusing to seed: mongodb+srv URLs are never local.');
  const hosts = m[1].split(',').map((h) => h.replace(/:\d+$/, '').toLowerCase());
  const bad = hosts.filter((h) => !LOCAL_HOSTS.has(h));
  if (bad.length) throw new Error(`Refusing to seed: DB_URL host ${bad.join(', ')} is not localhost.`);
}

function assertLocalApi(url) {
  const u = new URL(url);
  if (!LOCAL_HOSTS.has(u.hostname.toLowerCase())) {
    throw new Error(`Refusing to call ${u.hostname}: LOCAL_API_URL must point at localhost.`);
  }
}

function resolveBackendDir() {
  const candidates = [
    process.env.BACKEND_DIR,
    path.resolve(__dirname, '../../../CarRent-back'),
    path.resolve(__dirname, '../../../backend'),
  ].filter(Boolean);
  const found = candidates.find((d) => fs.existsSync(path.join(d, 'models', 'Reservation.js')));
  if (!found) throw new Error(`CarRent-back not found. Set BACKEND_DIR (tried: ${candidates.join(', ')}).`);
  return found;
}

// Default: the local stack of scripts/local-backend/README.md (MongoDB replica set rs0 on 27017).
const DB_URL =
  process.env.DB_URL ||
  process.env.MONGODB_URI ||
  process.env.MONGO_URI ||
  'mongodb://127.0.0.1:27017/cardnd_local?replicaSet=rs0&directConnection=true';
const API = (process.env.LOCAL_API_URL || 'http://127.0.0.1:5055').replace(/\/$/, '');
let BACKEND_DIR;
try {
  assertLocalMongo(DB_URL);
  assertLocalApi(API);
  BACKEND_DIR = resolveBackendDir();
} catch (err) {
  console.error(`[seed] ${err.message}`);
  process.exit(1);
}
// Everything is required from the backend's own module tree, so models and mongoose share one instance.
const breq = Module.createRequire(path.join(BACKEND_DIR, 'package.json'));
const mongoose = breq('mongoose');
const slugify = breq('slugify');

const model = (p) => breq(`./models/${p}`);
const Agency = model('agency');
const Car = model('car');
const Bike = model('bike');
const Brand = model('Brand');
const Category = model('category');
const AppParam = model('AppParam');
const PlatformConfig = model('PlatformConfig');
const BlogPost = model('blogPost');
const Reservation = model('Reservation');
const AgencyRules = model('agencyRule');

/* ── Data mirroring src/services/mock/fixtures.ts ───────────────────────── */

const CITY = 'Marrakech';
const COMMISSION = 0.15;
const net = (clientPrice) => Math.round(clientPrice / (1 + COMMISSION));

/** Main agency (paid delivery) and a second one with free delivery (the mock's «Livraison gratuite» cars). */
const AGENCIES = {
  atlas: {
    email: 'atlas-cars@cardnd.test',
    agencyName: 'Atlas Cars Marrakech',
    managerName: 'Youssef Benali',
    address: 'Rue de la Liberté, Guéliz, Marrakech',
    zone: 'Guéliz',
    deliveryEnabled: true,
    deliveryPrice: 150,
    rating: 4.8,
    totalReviews: 126,
    agencyType: 'both',
  },
  majorelle: {
    email: 'majorelle-rent@cardnd.test',
    agencyName: 'Majorelle Rent Marrakech',
    managerName: 'Salma Idrissi',
    address: 'Avenue Mohammed V, Hivernage, Marrakech',
    zone: 'Hivernage',
    deliveryEnabled: true,
    deliveryPrice: 0,
    rating: 4.7,
    totalReviews: 58,
    agencyType: 'cars',
  },
  activities: {
    // Name and e-mail the backend's experiences bootstrap looks for (services/bootstrapExperiences.js).
    email: 'contact.cardnd+experience@gmail.com',
    agencyName: 'Activity Agency Marrakech',
    managerName: 'Équipe Expériences',
    address: 'Place Jemaa el-Fna, Marrakech',
    zone: 'Médina',
    deliveryEnabled: false,
    deliveryPrice: 0,
    rating: 4.9,
    totalReviews: 40,
    agencyType: 'activities',
  },
};

// [brand, model, category, transmission, fuel, seats, client price/day, deposit, agency, year]
const CARS = [
  ['Renault', 'Clio', 'Économique', 'Manual', 'Diesel', 5, 299, 5000, 'atlas', 2025],
  ['Dacia', 'Sandero Stepway', 'Économique', 'Manual', 'Diesel', 5, 345, 5000, 'atlas', 2024],
  ['Peugeot', '208', 'Économique', 'Manual', 'Essence', 5, 345, 5000, 'atlas', 2024],
  ['Fiat', '500', 'Économique', 'Automatic', 'Essence', 4, 460, 5000, 'atlas', 2024],
  ['Dacia', 'Jogger', 'Van / MPV', 'Manual', 'Diesel', 7, 403, 6000, 'atlas', 2024],
  ['Dacia', 'Duster', 'SUV / 4×4', 'Manual', 'Diesel', 5, 518, 8000, 'atlas', 2024],
  ['Volkswagen', 'T-Roc', 'SUV / 4×4', 'Automatic', 'Diesel', 5, 575, 10000, 'majorelle', 2024],
  ['Hyundai', 'Tucson', 'SUV / 4×4', 'Automatic', 'Diesel', 5, 575, 10000, 'atlas', 2024],
  ['Cupra', 'Formentor', 'SUV / 4×4', 'Automatic', 'Diesel', 5, 920, 20000, 'majorelle', 2024],
  ['Volkswagen', 'Golf 8 R-Line', 'Sport', 'Automatic', 'Diesel', 5, 748, 10000, 'atlas', 2024],
  ['Mercedes-Benz', 'Classe C', 'Luxe', 'Automatic', 'Diesel', 5, 1150, 30000, 'majorelle', 2024],
  ['Range Rover', 'Evoque', 'SUV Luxe', 'Automatic', 'Diesel', 5, 1035, 8000, 'atlas', 2024],
  ['Range Rover', 'Sport', 'SUV Luxe', 'Automatic', 'Diesel', 5, 1955, 30000, 'atlas', 2024],
  ['Porsche', 'Macan', 'SUV Luxe', 'Automatic', 'Essence', 5, 2070, 30000, 'atlas', 2024],
];

// [brand, model, category, gearType, engineCC, price day 1, price from 2 days, deposit]
const BIKES = [
  ['Yamaha', 'TMAX 560', 'Scooter', 'automatic', 562, 920, 805, 10000],
  ['Honda', 'X-ADV 750', 'Scooter', 'automatic', 745, 1150, 1035, 15000],
  ['Honda', 'Africa Twin', 'Trail', 'manual', 1084, 1150, 1035, 15000],
];

const CAR_CATEGORIES = ['Économique', 'SUV / 4×4', 'Van / MPV', 'Sport', 'Luxe', 'SUV Luxe'];
const BIKE_CATEGORIES = ['Scooter', 'Trail'];

const CLIENT = { name: 'Client Test', email: 'client@cardnd.test', password: 'Client12345', phone: '+212612345678' };

/* Fixed ids so re-running the seed updates the same reservations. */
const RES_IDS = {
  upcoming: '65a0c0de0000000000000001',
  completed: '65a0c0de0000000000000002',
  cart: '65a0c0de0000000000000003',
};

const BLOG_POSTS = [
  {
    title: 'Conduire au Maroc : ce qu’il faut savoir avant de prendre la route',
    mainImage: '/static/experiences/ourika-piste-mulets-lg.jpg',
    sections: [
      { title: 'Permis et papiers', content: 'Un permis de conduire valide depuis au moins deux ans suffit pour louer une voiture au Maroc. Gardez-le sur vous avec une pièce d’identité.' },
      { title: 'Péages et stationnement', content: 'Sur les autoroutes, les péages se paient en espèces ou par carte. En ville, privilégiez les parkings surveillés.' },
    ],
  },
  {
    title: 'De Marrakech à Merzouga : la route du désert en 3 étapes',
    mainImage: '/static/experiences/merzouga-dunes-lg.jpg',
    sections: [
      { title: 'Prendre son temps', content: 'Comptez trois jours pour profiter de la route sans vous presser.' },
      { title: 'Le Tizi n’Tichka', content: 'Le col culmine à 2 260 m : roulez prudemment en hiver.' },
    ],
  },
];

/* ── Helpers ────────────────────────────────────────────────────────────── */

const log = (...a) => console.log('[seed]', ...a);
const upsert = (M, filter, doc) =>
  M.findOneAndUpdate(filter, { $set: doc }, { upsert: true, new: true, setDefaultsOnInsert: true });

/** Local date at midnight + n days, as `yyyy-MM-dd`. */
function ymd(offsetDays) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Same storage convention as the backend (combineDateAndTime): the date at that wall time, in UTC. */
function stamp(isoDate, time) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, h, mi));
}

async function http(method, url, body, token) {
  const res = await fetch(`${API}${url}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text.slice(0, 200) };
  }
  return { status: res.status, body: json };
}

/* ── Steps ──────────────────────────────────────────────────────────────── */

async function seedPlatform() {
  await upsert(AppParam, { key: 'longStayDiscounts' }, {
    value: { enabled: true, weeklyPct: 10, monthlyPct: 20 },
    updatedAt: new Date(),
  });
  await upsert(AppParam, { key: 'commissionRate' }, { value: COMMISSION, updatedAt: new Date() });
  await upsert(PlatformConfig, { key: 'global' }, {
    'onlinePaymentConfig.mode': 'full',
    minRentalDays: 1,
    freeCityDelivery: false,
    // Indicative display rates (MAD → EUR/USD): no live FX feed locally.
    'currencyConfig.EUR.override': 0.092,
    'currencyConfig.USD.override': 0.1,
  });
  log('platform: long stay 10 % / 20 %, online payment «full», min 1 day, indicative EUR/USD rates');
}

async function seedCategories() {
  const out = {};
  for (const [names, type] of [[CAR_CATEGORIES, 'cars'], [BIKE_CATEGORIES, 'bikes']]) {
    for (const name of names) {
      out[name] = await upsert(Category, { name, type }, { name, type, slug: slugify(name, { lower: true }) });
    }
  }
  log(`categories: ${Object.keys(out).length}`);
  return out;
}

async function seedAgencies() {
  const out = {};
  for (const [key, a] of Object.entries(AGENCIES)) {
    out[key] = await upsert(Agency, { email: a.email }, {
      ...a,
      city: CITY,
      phoneNumbers: ['+212524000000'],
      capacity: 30,
      status: 'active',
      minimumRentalDays: 1,
      isHidden: false,
      'onboarding.convention.signed': true,
      'onboarding.convention.signedAt': new Date('2025-05-01'),
      'onboarding.bankDetails.status': 'verified',
      'onboarding.bankDetails.verifiedAt': new Date('2025-05-02'),
      'onboarding.onlinePayment.enabled': true,
      'onboarding.onlinePayment.activatedAt': new Date('2025-05-02'),
      'onboarding.onlinePayment.conditionsVersion': 'local-seed',
      'onboarding.onlinePayment.conditionsAcceptedAt': new Date('2025-05-02'),
    });
  }
  // createdAt drives «Membre depuis»: pin it for the main agency.
  // (on the raw collection: Mongoose keeps `createdAt` immutable)
  await Agency.collection.updateOne({ _id: out.atlas._id }, { $set: { createdAt: new Date('2024-05-01') } });
  log(`agencies: ${Object.values(out).map((a) => a.agencyName).join(', ')}`);
  return out;
}

/** Default rules of the two car agencies (what the vehicle page lists under «Conditions»). */
async function seedAgencyRules(agencies) {
  const rules = [
    { title: 'Kilométrage', value: { thresholdPerDay: 200, pricePerKm: 2 } },
    { title: 'Âge et permis', value: 'Âge minimum 21 ans et permis de conduire valide depuis au moins 2 ans.' },
    { title: 'Caution', value: true, clientOn: 'Caution par empreinte bancaire ou en espèces au moment de la prise en charge.' },
    { title: 'Carburant', value: true, clientOn: 'Le véhicule est rendu avec le même niveau de carburant qu’au départ.' },
  ];
  for (const key of ['atlas', 'majorelle']) {
    const agencyId = agencies[key]._id;
    await upsert(AgencyRules, { agencyId, isDefault: true }, { agencyId, isDefault: true, name: 'Règles d’agence', rules });
  }
  log('agency rules: 2 default rule sets');
}

async function seedCars(agencies, categories) {
  const out = {};
  for (const [brand, subBrand, category, transmission, fuelType, seats, price, deposit, agencyKey, year] of CARS) {
    const agencyId = agencies[agencyKey]._id;
    const doc = await upsert(Car, { agencyId, brand, subBrand, city: CITY }, {
      agencyId,
      brand,
      subBrand,
      city: CITY,
      name: `SEED-${slugify(`${brand}-${subBrand}`, { lower: true, strict: true })}`,
      category,
      catSlug: slugify(category, { lower: true }),
      categoryId: categories[category]._id,
      transmission,
      fuelType,
      seats,
      pricePerDay: price,
      basePricePerDay: net(price),
      deposit,
      registrationYear: year,
      status: 'Available',
      images: [],
      displayCities: [],
      minRentalDays: 1,
    });
    out[`${brand} ${subBrand}`] = doc;
  }
  log(`cars: ${Object.keys(out).length} in ${CITY}`);
  return out;
}

async function seedBikes(agencies, categories) {
  const out = {};
  for (const [brandName, subName, category, gearType, engineCC, price, tierPrice, deposit] of BIKES) {
    const cat = categories[category];
    let brand = await Brand.findOne({ name: brandName });
    if (!brand) brand = new Brand({ name: brandName, brandType: 'bikes', subBrands: [] });
    let sub = brand.subBrands.find((s) => s.name === subName);
    if (!sub) {
      brand.subBrands.push({
        name: subName,
        category: cat._id,
        categoryName: cat.name,
        categorySlug: cat.slug,
        brandType: 'bikes',
      });
      await brand.save();
      sub = brand.subBrands.find((s) => s.name === subName);
    }
    const agencyId = agencies.atlas._id;
    const doc = await upsert(Bike, { agencyId, brand: brand._id, subBrand: sub._id, city: CITY }, {
      agencyId,
      brand: brand._id,
      subBrand: sub._id,
      city: CITY,
      categoryId: cat._id,
      catSlug: cat.slug,
      engineCC,
      modelYear: 2024,
      fuelType: 'essence',
      permitRequired: 'A',
      gearType,
      pricePerDay: price,
      basePricePerDay: net(price),
      pricingTiers: [
        { days: 1, pricePerDay: price, basePricePerDay: net(price) },
        { days: 2, pricePerDay: tierPrice, basePricePerDay: net(tierPrice) },
      ],
      deposit,
      status: 'active',
      images: [],
      displayCities: [],
      minRentalDays: 1,
    });
    out[`${brandName} ${subName}`] = doc;
  }
  log(`bikes: ${Object.keys(out).length} in ${CITY}`);
  return out;
}

async function seedExperiences() {
  // The backend's own catalogue (scripts/data/experiences/*.json): 8 Marrakech experiences, their
  // categories and 90 days of slots. Create-only and additive; tops slots up on every run.
  const { bootstrapExperiences } = breq('./services/bootstrapExperiences');
  await bootstrapExperiences();
  const Activity = model('Activity');
  const ActivitySlot = model('ActivitySlot');
  const count = await Activity.countDocuments({ status: 'active', isTemplate: { $ne: true } });
  const slots = await ActivitySlot.countDocuments({ date: { $gte: new Date() }, status: 'open' });
  log(`experiences: ${count} active, ${slots} open future slots`);
}

async function seedBlog() {
  // The BlogPost model exists but the backend does not mount its routes (app.js, F-05):
  // the posts are stored for completeness; the storefront keeps its editorial articles.
  for (const post of BLOG_POSTS) await upsert(BlogPost, { title: post.title }, post);
  log(`blog posts: ${BLOG_POSTS.length} stored (routes not mounted by the backend)`);
}

/** Two coupons for the checkout «Appliquer» (P3): one valid for a year, one at its usage limit. */
async function seedCoupons() {
  const Coupon = model('Coupon');
  const until = new Date(Date.now() + 365 * 86_400_000);
  await upsert(Coupon, { code: 'BIENVENUE10' }, {
    code: 'BIENVENUE10', label: 'Bienvenue', partnerName: 'Cardnd', clientDiscountPct: 10, partnerCommissionPct: 0,
    validFrom: null, validUntil: until, isActive: true,
  });
  await upsert(Coupon, { code: 'EPUISE5' }, {
    code: 'EPUISE5', label: 'Offre épuisée', partnerName: 'Cardnd', clientDiscountPct: 5, partnerCommissionPct: 0,
    maxUses: 1, usedCount: 1, validFrom: null, validUntil: until, isActive: true,
  });
  log('coupons: BIENVENUE10 (−10 %), EPUISE5 (usage limit reached)');
}

async function seedClient() {
  const reg = await http('POST', '/api/client/auth/register', {
    clientname: CLIENT.name,
    email: CLIENT.email,
    password: CLIENT.password,
    marketingConsent: false,
  });
  if (reg.status !== 201 && reg.status !== 409) {
    throw new Error(`register ${CLIENT.email}: HTTP ${reg.status} ${JSON.stringify(reg.body)}`);
  }
  const login = await http('POST', '/api/client/auth/login', { email: CLIENT.email, password: CLIENT.password });
  if (login.status !== 200 || !login.body?.token) {
    throw new Error(`login ${CLIENT.email}: HTTP ${login.status} ${JSON.stringify(login.body)}`);
  }
  const token = login.body.token;
  const upd = await http('POST', '/api/client/auth/profile/update', { phoneNumber: CLIENT.phone }, token);
  if (upd.status !== 200) log(`warning: phone update HTTP ${upd.status}`);
  log(`client: ${CLIENT.email} / ${CLIENT.password} (${reg.status === 201 ? 'registered' : 'already registered'})`);
  return { id: String(login.body.client.clientId), token };
}

/** A confirmed upcoming trip, a completed one (to rate) and an unpaid cart, for the trips page. */
async function seedReservations(clientId, cars, agencies) {
  const base = {
    client: clientId,
    email: CLIENT.email,
    firstName: 'Client',
    lastName: 'Test',
    phoneNumber: CLIENT.phone,
    country: 'Maroc',
    city: CITY,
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
  const money = (perDay, days) => {
    const total = perDay * days;
    const agencyRevenue = Math.round(total / (1 + COMMISSION));
    return { totalPrice: total, platformFee: total - agencyRevenue, agencyRevenue };
  };
  const rows = [
    {
      _id: RES_IDS.upcoming,
      car: cars['Hyundai Tucson']._id,
      start: ymd(40), end: ymd(44), pickupTime: '09:00', returnTime: '09:00',
      ...money(575, 4),
      status: 'confirmed',
      confirmedAt: new Date(),
      confirmedAgencyId: agencies.atlas._id,
      primaryAgencyId: agencies.atlas._id,
      voucher: { code: 'CDN-47391', pin: '481736', qrToken: 'local-seed', issuedAt: new Date() },
      payment: { provider: 'stripe', status: 'succeeded', amount: 2300, currency: 'mad', paidAt: new Date() },
    },
    {
      _id: RES_IDS.completed,
      car: cars['Dacia Duster']._id,
      start: ymd(-19), end: ymd(-14), pickupTime: '10:00', returnTime: '10:00',
      ...money(518, 5),
      status: 'completed',
      completedAt: new Date(),
      confirmedAgencyId: agencies.atlas._id,
      primaryAgencyId: agencies.atlas._id,
      voucher: { code: 'CDN-45120', pin: '275019', qrToken: 'local-seed', issuedAt: new Date() },
      payment: { provider: 'stripe', status: 'succeeded', amount: 2590, currency: 'mad', paidAt: new Date() },
    },
    {
      _id: RES_IDS.cart,
      car: cars['Peugeot 208']._id,
      start: ymd(58), end: ymd(60), pickupTime: '10:00', returnTime: '10:00',
      ...money(345, 2),
      status: 'abandoned',
      payment: { provider: 'stripe', status: 'canceled', amount: 690, currency: 'mad' },
    },
  ];
  for (const r of rows) {
    const { _id, start, end, ...rest } = r;
    await Reservation.findByIdAndUpdate(
      _id,
      {
        $set: {
          ...base,
          ...rest,
          startDate: stamp(start, r.pickupTime),
          returnDate: stamp(end, r.returnTime),
          clientHiddenAt: null,
          // Carts stay payable for 48 h from creation: refresh it on every run.
          ...(r.status === 'abandoned' ? { createdAt: new Date() } : {}),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true, timestamps: false },
    );
  }
  // A clean slate of favourites for the demo account.
  await model('client').updateOne({ _id: clientId }, { $set: { wishlist: [], activityWishlist: [] } });
  // The completed trip can be rated again after each seed (ratings are per vehicle and client).
  await model('Rating').deleteMany({ clientId, carId: cars['Dacia Duster']._id });
  // The agency chat thread the backend opens when an agency confirms (idempotent).
  const { openAgencyConversation } = breq('./services/agencyConversationService');
  const upcoming = await Reservation.findById(RES_IDS.upcoming).populate('car', 'agencyId');
  await openAgencyConversation(upcoming);
  log('reservations: 1 confirmed upcoming, 1 completed, 1 unpaid cart (+ agency chat thread)');
}

/* ── Main ───────────────────────────────────────────────────────────────── */

async function main() {
  log(`backend: ${BACKEND_DIR}`);
  log(`database: ${DB_URL.replace(/\/\/[^@]*@/, '//***@')}`);
  await mongoose.connect(DB_URL);

  await seedPlatform();
  const categories = await seedCategories();
  const agencies = await seedAgencies();
  await seedAgencyRules(agencies);
  const cars = await seedCars(agencies, categories);
  await seedBikes(agencies, categories);
  await seedExperiences();
  await seedBlog();
  await seedCoupons();
  const client = await seedClient();
  await seedReservations(client.id, cars, agencies);

  log('done.');
}

main()
  .then(() => mongoose.disconnect())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[seed] failed:', err.message);
    process.exit(1);
  });
