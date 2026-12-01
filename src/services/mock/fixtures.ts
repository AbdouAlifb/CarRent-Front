/*
 * Demo catalogue (phase 1 only). Mirrors the validated mockup so screens can be compared 1:1.
 * Nothing here is real: prices, agencies and ratings are illustrative.
 */
import type { City, Destination, Experience, IncludedItem, Thread, Tone, User, Vehicle, VehicleKind } from '../domain';

const vimg = (name: string) => new URL(`./media/vehicles/${name}.png`, import.meta.url).href;
export const pimg = (name: string) => new URL(`./media/places/${name}-lg.jpg`, import.meta.url).href;

export const PLACES = {
  route: pimg('ourika-piste-mulets'),
  ait: pimg('ait-ben-haddou'),
  camp: pimg('campement-desert'),
  caravane: pimg('caravane-dromadaires'),
  majorelle: pimg('jardin-majorelle'),
  koutoubia: pimg('koutoubia-marrakech'),
  fes: pimg('medina-fes'),
  dunes: pimg('merzouga-dunes'),
  setti: pimg('ourika-setti-fatma-riviere'),
  berline: pimg('transfert-berline-noire'),
  rue: pimg('transfert-marrakech-rue'),
  atlas: pimg('village-atlas'),
};

export const DEMO_USER: User = {
  id: 'u-1',
  name: 'Ali Abdou',
  email: 'contact@cardnd.com',
  phone: '+212 6 12 34 56 78',
  memberSince: '2025-03-01',
};

const INCLUDED: IncludedItem[] = [
  { icon: 'shieldCheck', title: 'Assurance tous risques', text: 'Franchise selon l’agence' },
  { icon: 'road', title: '200 km / jour', text: 'Kilomètres supplémentaires facturés par l’agence' },
  { icon: 'sparkle', title: 'Véhicule sanitisé', text: 'Désinfecté avant chaque location' },
  { icon: 'clock', title: 'Annulation', text: 'Selon la politique de remboursement affichée avant de réserver' },
  { icon: 'headset', title: 'Assistance Cardnd', text: 'Par chat et WhatsApp' },
  { icon: 'truck', title: 'Livraison possible', text: 'À votre adresse, selon l’agence' },
];

const RULES = [
  'Âge minimum 21 ans et permis de conduire valide depuis au moins 2 ans.',
  'Caution par empreinte bancaire ou en espèces au moment de la prise en charge.',
  'Le véhicule est rendu avec le même niveau de carburant qu’au départ.',
];

type Row = [
  id: string,
  name: string,
  kind: VehicleKind,
  category: string,
  transmission: string,
  fuel: string,
  seats: number,
  price: number,
  deposit: number,
  freeDelivery: boolean,
  extra?: { year?: string; tag?: [string, Tone]; tier?: number; off?: number[] },
];

const ROWS: Row[] = [
  [
    'clio',
    'Renault Clio',
    'car',
    'Économique',
    'Manuelle',
    'Diesel',
    5,
    299,
    5000,
    false,
    { year: '2025', tag: ['Nouveau', 'mint'], off: [24, 25] },
  ],
  ['stepway', 'Dacia Sandero Stepway', 'car', 'Économique', 'Manuelle', 'Diesel', 5, 345, 5000, false],
  ['208', 'Peugeot 208', 'car', 'Économique', 'Manuelle', 'Essence', 5, 345, 5000, false],
  [
    'fiat500',
    'Fiat 500',
    'car',
    'Économique',
    'Automatique',
    'Essence',
    4,
    460,
    5000,
    false,
    { tag: ['Aéroport', 'ink'] },
  ],
  ['jogger', 'Dacia Jogger', 'car', 'Van / MPV', 'Manuelle', 'Diesel', 7, 403, 6000, false],
  ['duster', 'Dacia Duster', 'car', 'SUV / 4×4', 'Manuelle', 'Diesel', 5, 518, 8000, false],
  [
    'troc',
    'Volkswagen T-Roc',
    'car',
    'SUV / 4×4',
    'Automatique',
    'Diesel',
    5,
    575,
    10000,
    true,
    { tag: ['Dispo aujourd’hui', 'lime'] },
  ],
  ['tucson', 'Hyundai Tucson', 'car', 'SUV / 4×4', 'Automatique', 'Diesel', 5, 575, 10000, false],
  ['formentor', 'Cupra Formentor', 'car', 'SUV / 4×4', 'Automatique', 'Diesel', 5, 920, 20000, true],
  ['golf', 'Volkswagen Golf 8 R-Line', 'car', 'Sport', 'Automatique', 'Diesel', 5, 748, 10000, false],
  ['classec', 'Mercedes-Benz Classe C', 'car', 'Luxe', 'Automatique', 'Diesel', 5, 1150, 30000, true],
  [
    'evoque',
    'Range Rover Evoque',
    'car',
    'SUV Luxe',
    'Automatique',
    'Diesel',
    5,
    1035,
    8000,
    false,
    { tag: ['Dispo aujourd’hui', 'lime'] },
  ],
  ['rrsport', 'Range Rover Sport', 'car', 'SUV Luxe', 'Automatique', 'Diesel', 5, 1955, 30000, false],
  ['macan', 'Porsche Macan', 'car', 'SUV Luxe', 'Automatique', 'Essence', 5, 2070, 30000, false],
  ['tmax', 'Yamaha TMAX 560', 'moto', 'Scooter', 'Automatique', 'Essence', 2, 920, 10000, false, { tier: 805 }],
  ['xadv', 'Honda X-ADV 750', 'moto', 'Scooter', 'Automatique (DCT)', 'Essence', 2, 1150, 15000, false, { tier: 1035 }],
  [
    'africatwin',
    'Honda Africa Twin',
    'moto',
    'Trail',
    'Manuelle',
    'Essence',
    2,
    1150,
    15000,
    false,
    { tier: 1035, tag: ['Aventure', 'ink'] },
  ],
];

/** Day-of-month numbers (in the month after "today") the vehicle is already booked. */
export const OFF_DAYS: Record<string, number[]> = {};

export const VEHICLES: Vehicle[] = ROWS.map(
  ([id, name, kind, category, transmission, fuel, seats, price, deposit, freeDelivery, extra = {}]) => {
    OFF_DAYS[id] = extra.off ?? [20 + (price % 5), 21 + (price % 5)];
    return {
      id,
      name,
      year: extra.year,
      kind,
      category,
      transmission,
      fuel,
      seats,
      pricePerDay: price,
      tierPricePerDay: extra.tier,
      deposit,
      freeDelivery,
      image: vimg(id),
      tag: extra.tag ? { label: extra.tag[0], tone: extra.tag[1] } : undefined,
      city: 'Marrakech',
      gallery: [PLACES.route, PLACES.rue],
      agency: {
        id: 'ag-1',
        name: 'Agence partenaire vérifiée',
        city: 'Marrakech',
        verified: true,
        responseTime: 'Répond en 12 min en moyenne',
        rating: { average: 4.8, count: 126 },
      },
      mileage: '200 km / jour',
      displayCities: [],
      canonicalId: id,
      minDays: 1,
      rating: undefined,
      included: INCLUDED,
      rules: RULES,
      unavailable: [],
    };
  },
);

export const VEHICLE_CITIES: City[] = (
  [
    ['Marrakech', 29],
    ['Marrakech – Aéroport', 2],
    ['Casablanca', 32],
    ['Casablanca – Aéroport', 10],
    ['Rabat', 23],
    ['Agadir', 26],
    ['Fès', 25],
    ['Tanger', 15],
    ['Essaouira', 8],
    ['Dakhla', 7],
  ] as const
).map(([name, n]) => ({ id: name, name, caption: `${n} véhicules` }));

/** Representative vehicle per category (home tiles). */
export const CATEGORY_IMAGE: Record<string, string> = {
  Économique: 'clio',
  'SUV / 4×4': 'duster',
  'Van / MPV': 'jogger',
  Sport: 'golf',
  Luxe: 'classec',
  'SUV Luxe': 'rrsport',
  Scooter: 'xadv',
  Trail: 'africatwin',
};

export const DESTINATIONS: Destination[] = [
  {
    city: 'Marrakech',
    vehicles: 29,
    code: 'RAK',
    image: PLACES.koutoubia,
    imageAlt: 'Minaret de la Koutoubia à Marrakech',
  },
  { city: 'Casablanca', vehicles: 32, code: 'CMN' },
  { city: 'Fès', vehicles: 25, code: 'FEZ', image: PLACES.fes, imageAlt: 'Porte de la médina de Fès' },
  { city: 'Agadir', vehicles: 26, code: 'AGA' },
  { city: 'Rabat', vehicles: 23, code: 'RBA' },
  { city: 'Tanger', vehicles: 15, code: 'TNG' },
  { city: 'Nador', vehicles: 12, code: 'NDR' },
  { city: 'Essaouira', vehicles: 8, code: 'ESU' },
  { city: 'Dakhla', vehicles: 7, code: 'VIL' },
];

type Pack = [label: string, price: number, popular?: boolean, groupPrice?: number];
type Addon = [label: string, price: number];

interface ExpRow {
  id: string;
  title: string;
  category: string;
  image: string;
  imageAlt: string;
  gallery: [string, string];
  duration: string;
  minutes: number;
  group: string;
  max: number;
  difficulty?: string;
  start?: string;
  cancellation: string;
  mode: string;
  place: string;
  pricing: Experience['pricing'];
  tiers?: number[];
  child: number | null;
  packs: Pack[];
  addons: Addon[];
  description: string;
  included: string;
  excluded: string;
  bring: string;
  meetingPoint: string;
}

const EXP_ROWS: ExpRow[] = [
  {
    id: 'agafay',
    title: 'Agafay : quad, dromadaire et dîner-spectacle',
    category: 'Excursions & Désert',
    image: PLACES.camp,
    imageAlt: 'Campement dans le désert d’Agafay',
    gallery: [PLACES.caravane, PLACES.dunes],
    duration: '8 h',
    minutes: 480,
    group: 'Jusqu’à 30 pers.',
    max: 30,
    start: '14:00',
    cancellation: 'Annulation flexible',
    mode: 'Excursion partagée',
    place: 'Au départ de Marrakech',
    pricing: 'per_person',
    child: 700,
    packs: [
      ['Formule complète', 1030, true],
      ['Dromadaire et dîner-spectacle', 700],
      ['Formule complète, transfert privatisé', 1890],
    ],
    addons: [
      ['Buggy biplace au lieu du quad', 320],
      ['Accès à la piscine du campement', 160],
      ['Bouteille de vin marocain', 240],
    ],
    description:
      'Départ de Marrakech en début d’après-midi vers le désert de pierres d’Agafay. Deux heures de quad entre les collines, une balade à dromadaire au coucher du soleil en tenue traditionnelle, puis dîner marocain et spectacle au campement.',
    included: 'Transfert aller-retour depuis Marrakech, quad 2 h, dromadaire 1 h, dîner et spectacle, thé et eau.',
    excluded: 'Boissons alcoolisées, pourboires.',
    bring: 'Lunettes de soleil, foulard, chaussures fermées et une veste pour la soirée.',
    meetingPoint: 'Prise en charge à votre hôtel ou riad entre 14 h 30 et 15 h 30, retour entre 21 h 30 et 22 h 30.',
  },
  {
    id: 'ourika',
    title: 'Vallée de l’Ourika et cascades de Setti Fatma',
    category: 'Montagne & Nature',
    image: PLACES.setti,
    imageAlt: 'Tables au bord de l’oued à Setti Fatma',
    gallery: [PLACES.route, PLACES.atlas],
    duration: '8 h',
    minutes: 480,
    group: 'Jusqu’à 16 pers.',
    max: 16,
    difficulty: 'Modérée',
    cancellation: 'Annulation flexible',
    mode: 'Excursion',
    place: 'Haut Atlas · au départ de Marrakech',
    pricing: 'per_person',
    child: 100,
    packs: [
      ['Découverte de la vallée', 140],
      ['Journée complète avec déjeuner', 280, true],
    ],
    addons: [
      ['Randonnée jusqu’à la 7e cascade', 130],
      ['Déjeuner au bord de l’oued', 140],
      ['Mulet pour la montée', 110],
    ],
    description:
      'Route vers le Haut Atlas à travers les villages berbères de la vallée de l’Ourika, puis montée vers les cascades de Setti Fatma avec un guide local.',
    included: 'Transport aller-retour, guide local, arrêts photo dans la vallée.',
    excluded: 'Déjeuner selon la formule, pourboires.',
    bring: 'Chaussures de marche, eau, protection solaire.',
    meetingPoint: 'Prise en charge à votre hôtel ou riad à Marrakech, le matin.',
  },
  {
    id: 'majorelle',
    title: 'Jardin Majorelle et musées',
    category: 'Culture & Musées',
    image: PLACES.majorelle,
    imageAlt: 'Jardin Majorelle',
    gallery: [PLACES.koutoubia, PLACES.rue],
    duration: '2 h 30',
    minutes: 150,
    group: 'Jusqu’à 20 pers.',
    max: 20,
    start: '08:30',
    cancellation: 'Annulation modérée',
    mode: 'Visite',
    place: 'Marrakech · Guéliz',
    pricing: 'per_person',
    child: 0,
    packs: [
      ['Jardin Majorelle et musée Yves Saint Laurent', 420, true],
      ['Jardin et musée berbère', 260],
      ['Visite avec transfert', 620, false, 540],
    ],
    addons: [
      ['Guide privé', 300],
      ['Pause café', 90],
    ],
    description:
      'Entrée au jardin bleu imaginé par Jacques Majorelle, puis visite des musées voisins selon la formule choisie. Arrivée tôt le matin, avant l’affluence.',
    included: 'Entrées selon la formule, transfert pour la formule avec transfert.',
    excluded: 'Guide (en option), pourboires.',
    bring: 'Une pièce d’identité, une bouteille d’eau.',
    meetingPoint: 'Entrée du Jardin Majorelle, rue Yves Saint Laurent, à 08 h 30.',
  },
  {
    id: 'merzouga',
    title: 'Merzouga : 3 jours dans les dunes',
    category: 'Excursions & Désert',
    image: PLACES.dunes,
    imageAlt: 'Dunes du désert de Merzouga',
    gallery: [PLACES.caravane, PLACES.ait],
    duration: '3 jours',
    minutes: 4320,
    group: 'Jusqu’à 17 pers.',
    max: 17,
    difficulty: 'Facile',
    start: '07:00',
    cancellation: 'Annulation flexible',
    mode: 'Circuit partagé',
    place: 'Au départ de Marrakech',
    pricing: 'per_person',
    child: 760,
    packs: [
      ['Campement confort', 1030, true],
      ['Tente deluxe avec salle de bain', 1460],
      ['Tente deluxe climatisée', 1730],
    ],
    addons: [
      ['Guide à Aït Ben Haddou', 30],
      ['Quad dans les dunes', 270],
      ['Sandboard', 110],
    ],
    description:
      'Trois jours par le col du Tizi n’Tichka, Aït Ben Haddou et les gorges du Dadès jusqu’aux dunes de l’erg Chebbi. Coucher de soleil à dromadaire et nuit au campement.',
    included: 'Transport, hébergement, dîners et petits-déjeuners, balade à dromadaire.',
    excluded: 'Déjeuners, entrées de sites, pourboires.',
    bring: 'Vêtements chauds pour la nuit, lampe frontale, protection solaire.',
    meetingPoint: 'Départ de Marrakech à 07 h 00, prise en charge à votre hôtel ou riad.',
  },
  {
    id: 'ait',
    title: 'Aït Ben Haddou et Ouarzazate, excursion privée',
    category: 'Excursions & Désert',
    image: PLACES.ait,
    imageAlt: 'Ksar d’Aït Ben Haddou',
    gallery: [PLACES.route, PLACES.caravane],
    duration: '11 h 30',
    minutes: 690,
    group: 'Groupe privé',
    max: 8,
    cancellation: 'Annulation flexible',
    mode: 'Excursion privée',
    place: 'Au départ de Marrakech',
    pricing: 'tiered',
    tiers: [2040, 1070, 760, 590],
    child: 190,
    packs: [['Excursion privée avec chauffeur', 0, true]],
    addons: [
      ['Visite des studios de cinéma', 50],
      ['Kasbah Taourirt', 20],
      ['Déjeuner', 140],
    ],
    description:
      'Une journée privée par le col du Tizi n’Tichka jusqu’au ksar d’Aït Ben Haddou, puis Ouarzazate et ses studios de cinéma. Le prix par personne baisse avec la taille du groupe.',
    included: 'Véhicule privé avec chauffeur, carburant, arrêts photo.',
    excluded: 'Entrées et déjeuner (en option), pourboires.',
    bring: 'Protection solaire, chaussures confortables.',
    meetingPoint: 'Prise en charge à votre hôtel ou riad à Marrakech.',
  },
  {
    id: 'toubkal',
    title: 'Ascension du Toubkal en 2 jours',
    category: 'Montagne & Nature',
    image: PLACES.atlas,
    imageAlt: 'Village du Haut Atlas',
    gallery: [PLACES.route, PLACES.setti],
    duration: '2 jours',
    minutes: 2160,
    group: 'Groupe privé',
    max: 8,
    difficulty: 'Difficile',
    cancellation: 'Annulation modérée',
    mode: 'Trek privé',
    place: 'Imlil · Haut Atlas',
    pricing: 'tiered',
    tiers: [4860, 3130, 2700, 2380],
    child: null,
    packs: [['Trek privé avec guide de montagne', 0, true]],
    addons: [
      ['Location de crampons', 270],
      ['Chaussures de randonnée', 160],
      ['Bâtons de marche', 90],
    ],
    description:
      'Montée depuis Imlil jusqu’au refuge, nuit en montagne puis ascension du plus haut sommet d’Afrique du Nord (4 167 m) avec un guide de montagne.',
    included: 'Guide de montagne, nuit au refuge, repas pendant le trek, transport depuis Marrakech.',
    excluded: 'Équipement technique (en option), pourboires.',
    bring: 'Vêtements chauds, sac de couchage, frontale, bonne condition physique.',
    meetingPoint: 'Prise en charge à Marrakech, tôt le matin.',
  },
  {
    id: 'fes',
    title: 'De Marrakech à Fès par le désert, 3 jours',
    category: 'Excursions & Désert',
    image: PLACES.caravane,
    imageAlt: 'Caravane de dromadaires dans les dunes',
    gallery: [PLACES.fes, PLACES.dunes],
    duration: '3 jours',
    minutes: 4320,
    group: 'Groupe privé',
    max: 8,
    cancellation: 'Annulation flexible',
    mode: 'Circuit privé',
    place: 'Marrakech → Merzouga → Fès',
    pricing: 'tiered',
    tiers: [9990, 5350, 4700, 4270],
    child: 1730,
    packs: [['Circuit privé, arrivée à Fès', 0, true]],
    addons: [
      ['Tentes climatisées', 220],
      ['Surclassement hôtel', 430],
      ['Quad dans les dunes', 270],
    ],
    description:
      'Traversée privée du Haut Atlas jusqu’aux dunes de Merzouga, nuit au campement, puis route par le Moyen Atlas jusqu’à Fès.',
    included: 'Véhicule privé avec chauffeur, hébergements, dîners et petits-déjeuners, balade à dromadaire.',
    excluded: 'Déjeuners, entrées de sites, pourboires.',
    bring: 'Vêtements chauds pour le désert, protection solaire.',
    meetingPoint: 'Prise en charge à Marrakech, dépôt à votre hôtel à Fès.',
  },
  {
    id: 'transfert',
    title: 'Transfert privé depuis l’aéroport de Marrakech',
    category: 'Transferts & Transport',
    image: PLACES.berline,
    imageAlt: 'Berline de transfert',
    gallery: [PLACES.koutoubia, PLACES.rue],
    duration: '30 min',
    minutes: 30,
    group: 'Jusqu’à 7 pers.',
    max: 7,
    cancellation: 'Annulation flexible',
    mode: 'Transfert privé',
    place: 'Aéroport Marrakech-Ménara',
    pricing: 'per_group',
    child: null,
    packs: [['Berline', 160, true]],
    addons: [
      ['Siège bébé', 50],
      ['Attente (par heure)', 100],
      ['Arrêt en route', 80],
    ],
    description:
      'Votre chauffeur vous attend à l’arrivée avec un panneau à votre nom et vous dépose à votre hôtel ou riad. Prix fixe par véhicule.',
    included: 'Accueil à l’aéroport, véhicule privé, bagages.',
    excluded: 'Pourboires.',
    bring: 'Votre numéro de vol.',
    meetingPoint: 'Hall des arrivées, aéroport Marrakech-Ménara.',
  },
];

const fromPrice = (r: ExpRow) =>
  r.pricing === 'tiered' && r.tiers
    ? Math.min(...r.tiers)
    : Math.min(...r.packs.map(([, p, , g]) => (g ? Math.min(p, g) : p)));

export const EXPERIENCES: Experience[] = EXP_ROWS.map((r) => ({
  id: r.id,
  title: r.title,
  category: r.category,
  city: 'Marrakech',
  image: r.image,
  imageAlt: r.imageAlt,
  duration: r.duration,
  durationMinutes: r.minutes,
  groupLabel: r.group,
  difficulty: r.difficulty,
  fromPrice: fromPrice(r),
  priceUnit: r.pricing === 'per_group' ? 'vehicle' : 'person',
  gallery: r.gallery,
  startTime: r.start,
  cancellation: r.cancellation,
  mode: r.mode,
  place: r.place,
  description: r.description,
  included: r.included,
  excluded: r.excluded,
  bring: r.bring,
  meetingPoint: r.meetingPoint,
  pricing: r.pricing,
  tiers: r.tiers,
  maxGroup: r.max,
  childPrice: r.child,
  packs: r.packs.map(([label, price, popular, groupPrice], i) => ({
    id: `${r.id}-p${i}`,
    label,
    price,
    popular,
    groupPrice,
    // P6: the demo options' bounds (1 … group max) and what they ask at booking (experienceOption).
    bounds: { min: 1, max: r.max, fixed: r.max === 1 },
    infants: r.id !== 'agafay' && r.id !== 'toubkal',
    ...experienceOption(`${r.id}-p${i}`),
  })),
  addons: r.addons.map(([label, price], i) => ({ id: `${r.id}-a${i}`, label, price })),
  languages: ['Français', 'English', 'العربية'],
}));

/* ── P6 demo options: pickup, free entry, questions, per-participant details, departure times ── */
/** Hoisted (the EXPERIENCES map above runs first). */
function experienceOption(packId: string): Partial<Experience['packs'][number]> {
  const options: Record<string, Partial<Experience['packs'][number]>> = {
    'ourika-p1': {
      description: 'Journée complète avec déjeuner au bord de l’oued et prise en charge à votre hôtel.',
      pickup: {
        coverage: 'place_list',
        places: [
          { id: 'pk-gueliz', name: 'Guéliz · place du 16 Novembre', surcharge: 0 },
          { id: 'pk-medina', name: 'Médina · place Jemaa el-Fna', surcharge: 0 },
          { id: 'pk-palmeraie', name: 'Palmeraie · hôtels et riads', surcharge: 50 },
        ],
        confirmationTiming: 'L’heure exacte de prise en charge vous est confirmée la veille.',
      },
      questions: [
        {
          key: 'diet',
          label: 'Régime alimentaire',
          type: 'select',
          required: true,
          choices: ['Aucun', 'Végétarien', 'Sans gluten'],
        },
      ],
    },
    'majorelle-p0': {
      eligibility: {
        instructions: 'Entrée gratuite pour les résidents marocains de moins de 18 ans, sur justificatif.',
      },
      requirements: { adultCompanion: true },
    },
    'merzouga-p0': { requirements: { minAge: 6, adultCompanion: false } },
  };
  return options[packId] ?? {};
}

/** Departure times of the demo experiences (one per day unless listed). */
export const EXPERIENCE_TIMES: Record<string, string[]> = {
  transfert: ['06:00', '10:00', '14:00', '20:00'],
  ourika: ['08:30', '10:00'],
};

export const EXPERIENCE_CITIES: City[] = [
  { id: 'Marrakech', name: 'Marrakech', caption: `${EXPERIENCES.length} expériences · départs et transferts` },
];

export const EXPERIENCE_CATEGORIES = [
  'Excursions & Désert',
  'Montagne & Nature',
  'Culture & Musées',
  'Transferts & Transport',
];

export const SUPPORT_THREAD: Thread = {
  id: 'support',
  kind: 'support',
  name: 'Support Cardnd',
  subtitle: 'Assistance Cardnd',
  initials: 'C',
  unread: true,
  time: '09:12',
  messages: [
    {
      id: 's1',
      from: 'them',
      text: 'Bonjour Ali, bienvenue sur Cardnd. Une question sur une réservation, une livraison ou un changement d’horaire ? Écrivez-nous ici.',
      time: '09:12',
    },
    { id: 's2', from: 'them', text: 'Notre équipe vous répond 24 h/24, 7 j/7, ici ou sur WhatsApp.', time: '09:12' },
  ],
};

export const AGENCY = {
  id: 'ag-1',
  slug: 'atlas-cars-marrakech',
  name: 'Atlas Cars Marrakech',
  city: 'Marrakech',
  verified: true,
  responseTime: 'Répond en 12 min en moyenne',
  rating: { average: 4.8, count: 126 },
  description:
    'Agence familiale installée à Guéliz. Véhicules récents, livraison à l’aéroport Marrakech-Ménara et dans les riads de la médina.',
  address: 'Rue de la Liberté, Guéliz, Marrakech',
  memberSince: '2024-05-01',
};

export const BLOG_POSTS = [
  {
    id: 'conduire-au-maroc',
    title: 'Conduire au Maroc : ce qu’il faut savoir avant de prendre la route',
    excerpt: 'Permis, priorités, ronds-points, péages et stationnement : les règles utiles pour un premier road trip.',
    image: PLACES.route,
    imageAlt: 'Piste dans la vallée de l’Ourika',
    date: '2026-09-18',
    category: 'Conseils',
    readingMinutes: 6,
    paragraphs: [
      'Un permis de conduire valide depuis au moins deux ans suffit pour louer une voiture au Maroc. Gardez-le sur vous avec une pièce d’identité.',
      'Sur les autoroutes, les péages se paient en espèces ou par carte. En ville, privilégiez les parkings surveillés.',
      'Avant de partir, vérifiez avec l’agence le niveau de carburant et les éventuelles rayures, photos à l’appui.',
    ],
  },
  {
    id: 'route-du-desert',
    title: 'De Marrakech à Merzouga : la route du désert en 3 étapes',
    excerpt:
      'Col du Tizi n’Tichka, Aït Ben Haddou, gorges du Dadès : un itinéraire à faire en voiture ou avec un guide.',
    image: PLACES.dunes,
    imageAlt: 'Dunes de Merzouga',
    date: '2026-08-02',
    category: 'Itinéraires',
    readingMinutes: 8,
    paragraphs: [
      'Comptez trois jours pour profiter de la route sans vous presser.',
      'Le col du Tizi n’Tichka culmine à 2 260 m : roulez prudemment en hiver.',
      'Un SUV n’est pas obligatoire, mais il est plus confortable sur les pistes autour de Merzouga.',
    ],
  },
  {
    id: 'marrakech-en-48h',
    title: 'Marrakech en 48 heures',
    excerpt: 'Jardin Majorelle, médina, Agafay au coucher du soleil : un week-end bien rempli.',
    image: PLACES.majorelle,
    imageAlt: 'Jardin Majorelle',
    date: '2026-06-21',
    category: 'Destinations',
    readingMinutes: 5,
    paragraphs: [
      'Arrivez tôt au Jardin Majorelle pour éviter la foule.',
      'L’après-midi, filez vers le désert d’Agafay, à 40 minutes de la ville.',
    ],
  },
];
