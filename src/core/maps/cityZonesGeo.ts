export type ZoneGeo = { lat: number; lng: number; radius: number }; // meters
export type CityGeoMap = Record<string, Record<string, ZoneGeo>>;
export type CityCenterMap = Record<string, { lat: number; lng: number; radius: number }>;

export const CITY_CENTERS: CityCenterMap = {
  casablanca:  { lat: 33.5731, lng: -7.5898, radius: 2500 },
  rabat:       { lat: 34.0209, lng: -6.8416, radius: 2000 },
  fes:         { lat: 34.0181, lng: -5.0078, radius: 2000 },
  marrakech:   { lat: 31.6295, lng: -7.9811, radius: 2200 },
  tangier:     { lat: 35.7595, lng: -5.8340, radius: 2200 },
  agadir:      { lat: 30.4278, lng: -9.5981, radius: 2200 },
  meknes:      { lat: 33.8935, lng: -5.5473, radius: 2000 },
  oujda:       { lat: 34.6814, lng: -1.9086, radius: 2000 },
  kenitra:     { lat: 34.2610, lng: -6.5802, radius: 2000 },
  tetouan:     { lat: 35.5785, lng: -5.3684, radius: 2000 },
  safi:        { lat: 32.2994, lng: -9.2372, radius: 2200 },
  temara:      { lat: 33.9287, lng: -6.9063, radius: 2000 },
  mohammedia:  { lat: 33.7070, lng: -7.3849, radius: 2000 },
  "el-jadida": { lat: 33.2566, lng: -8.5083, radius: 2200 },
  nador:       { lat: 35.1681, lng: -2.9335, radius: 2200 },
  "beni-mellal": { lat: 32.3373, lng: -6.3498, radius: 2000 },
  chefchaouen: { lat: 35.1686, lng: -5.2636, radius: 1600 },
  essaouira:   { lat: 31.5085, lng: -9.7595, radius: 1800 },
  ouarzazate:  { lat: 30.9194, lng: -6.8937, radius: 1800 },
  taroudant:   { lat: 30.4703, lng: -8.8769, radius: 1800 },
};

// Slugs must match your CITY_ZONES values (lowercase, kebab-case)
export const CITY_ZONES_GEO: CityGeoMap = {
  casablanca: {
    "anfa": { lat: 33.592, lng: -7.655, radius: 1100 },
    "ain-diab": { lat: 33.594, lng: -7.688, radius: 1200 },
    "bourgogne": { lat: 33.602, lng: -7.646, radius: 1000 },
    "racine": { lat: 33.589, lng: -7.638, radius: 900 },
    "gauthier": { lat: 33.592, lng: -7.635, radius: 900 },
    "maarif": { lat: 33.586, lng: -7.637, radius: 1000 },
    "maarif-extension": { lat: 33.582, lng: -7.630, radius: 1000 },
    "californie": { lat: 33.537, lng: -7.603, radius: 1200 },
    "beausejour": { lat: 33.560, lng: -7.649, radius: 1000 },
    "oasis": { lat: 33.562, lng: -7.643, radius: 1000 },
    "ain-chock": { lat: 33.554, lng: -7.635, radius: 1200 },
    "hay-hassani": { lat: 33.556, lng: -7.673, radius: 1200 },
    "oulfa": { lat: 33.549, lng: -7.702, radius: 1200 },
    "sidi-maarouf": { lat: 33.523, lng: -7.637, radius: 1400 },
    "sidi-othmane": { lat: 33.569, lng: -7.560, radius: 1200 },
    "ben-msick": { lat: 33.572, lng: -7.581, radius: 1000 },
    "sbata": { lat: 33.560, lng: -7.565, radius: 1200 },
    "derb-sultan": { lat: 33.574, lng: -7.602, radius: 900 },
    "mers-sultan": { lat: 33.578, lng: -7.610, radius: 900 },
    "roches-noires": { lat: 33.607, lng: -7.590, radius: 1000 },
    "ain-sebaa": { lat: 33.614, lng: -7.499, radius: 1400 },
    "sidi-bernoussi": { lat: 33.612, lng: -7.488, radius: 1400 },
    "corniche": { lat: 33.602, lng: -7.701, radius: 1200 },
    "ancienne-medina": { lat: 33.603, lng: -7.616, radius: 900 },
    "port-marina": { lat: 33.607, lng: -7.615, radius: 1000 },
  },

  rabat: {
    "agdal": { lat: 34.008, lng: -6.852, radius: 900 },
    "hay-riad": { lat: 33.967, lng: -6.866, radius: 1300 },
    "souissi": { lat: 33.986, lng: -6.853, radius: 1400 },
    "hassan": { lat: 34.009, lng: -6.835, radius: 900 },
    "ocean": { lat: 34.016, lng: -6.849, radius: 900 },
    "yacoub-el-mansour": { lat: 34.011, lng: -6.870, radius: 1300 },
    "akkari": { lat: 34.007, lng: -6.860, radius: 900 },
    "medina": { lat: 34.022, lng: -6.836, radius: 800 },
    "les-orangers": { lat: 34.008, lng: -6.848, radius: 800 },
    "el-irfane": { lat: 33.998, lng: -6.861, radius: 1100 },
  },

  fes: {
    "fes-el-bali": { lat: 34.064, lng: -4.973, radius: 1000 },
    "fes-jdid": { lat: 34.060, lng: -4.999, radius: 900 },
    "ville-nouvelle": { lat: 34.022, lng: -5.012, radius: 1300 },
    "zouagha": { lat: 34.026, lng: -5.004, radius: 1200 },
    "sais": { lat: 33.995, lng: -4.999, radius: 1200 },
    "narjiss": { lat: 34.016, lng: -5.002, radius: 1000 },
    "mont-fleuri": { lat: 34.018, lng: -5.034, radius: 900 },
    "agdal-fes": { lat: 34.032, lng: -5.009, radius: 900 },
    "ain-smen": { lat: 34.013, lng: -4.973, radius: 1000 },
    "andalous": { lat: 34.060, lng: -4.958, radius: 900 },
  },

  marrakech: {
    "gueliz": { lat: 31.634, lng: -8.008, radius: 1100 },
    "hivernage": { lat: 31.618, lng: -8.010, radius: 1100 },
    "medina": { lat: 31.625, lng: -7.989, radius: 1000 },
    "mhamid": { lat: 31.595, lng: -8.020, radius: 1400 },
    "sidi-ghanem": { lat: 31.676, lng: -8.054, radius: 1200 },
    "targa": { lat: 31.655, lng: -8.036, radius: 1300 },
    "massira": { lat: 31.630, lng: -8.059, radius: 1200 },
    "agdal": { lat: 31.602, lng: -7.996, radius: 1300 },
    "syba": { lat: 31.616, lng: -7.968, radius: 1200 },
    "daoudiate": { lat: 31.648, lng: -8.036, radius: 1000 },
    "amerchich": { lat: 31.646, lng: -8.018, radius: 1000 },
    "menara": { lat: 31.610, lng: -8.037, radius: 1500 },
    "palmeraie": { lat: 31.669, lng: -7.972, radius: 2000 },
    "bab-doukkala": { lat: 31.636, lng: -8.006, radius: 800 },
    "semlalia": { lat: 31.641, lng: -8.022, radius: 900 },
  },

  tangier: {
    "malabata": { lat: 35.769, lng: -5.782, radius: 1100 },
    "marshan": { lat: 35.780, lng: -5.810, radius: 900 },
    "iberia": { lat: 35.772, lng: -5.813, radius: 900 },
    "boubana": { lat: 35.738, lng: -5.826, radius: 1400 },
    "achakkar": { lat: 35.708, lng: -5.922, radius: 1800 },
    "kasbah": { lat: 35.788, lng: -5.812, radius: 700 },
    "medina": { lat: 35.782, lng: -5.812, radius: 800 },
    "charf": { lat: 35.752, lng: -5.790, radius: 1100 },
    "charf-souani": { lat: 35.746, lng: -5.803, radius: 1200 },
    "moghogha": { lat: 35.747, lng: -5.844, radius: 1400 },
    "gzenaya": { lat: 35.727, lng: -5.906, radius: 1500 },
    "dradeb": { lat: 35.757, lng: -5.835, radius: 1000 },
    "castilla": { lat: 35.757, lng: -5.821, radius: 1000 },
  },

  agadir: {
    "founty": { lat: 30.386, lng: -9.574, radius: 1200 },
    "marina": { lat: 30.428, lng: -9.624, radius: 900 },
    "talborjt": { lat: 30.420, lng: -9.593, radius: 900 },
    "hay-essalam": { lat: 30.402, lng: -9.564, radius: 1200 },
    "dakhla": { lat: 30.403, lng: -9.550, radius: 1300 },
    "bensergao": { lat: 30.361, lng: -9.541, radius: 1400 },
    "tikiouine": { lat: 30.354, lng: -9.505, radius: 1500 },
    "hay-mohammadi": { lat: 30.425, lng: -9.556, radius: 1400 },
    "anza": { lat: 30.451, lng: -9.659, radius: 1400 },
    "cite-suisse": { lat: 30.408, lng: -9.589, radius: 900 },
  },

  meknes: {
    "hamria": { lat: 33.895, lng: -5.541, radius: 900 },
    "ville-nouvelle": { lat: 33.891, lng: -5.537, radius: 900 },
    "medina": { lat: 33.895, lng: -5.567, radius: 900 },
    "marjane-toulal": { lat: 33.862, lng: -5.490, radius: 1400 },
    "ouislane": { lat: 33.858, lng: -5.507, radius: 1300 },
    "sidi-bouzekri": { lat: 33.885, lng: -5.535, radius: 1200 },
    "beni-mhamed": { lat: 33.883, lng: -5.555, radius: 1200 },
    "ain-sloughi": { lat: 33.877, lng: -5.545, radius: 1100 },
    "al-ismailia": { lat: 33.893, lng: -5.540, radius: 900 },
  },

  oujda: {
    "hay-al-qods": { lat: 34.688, lng: -1.889, radius: 1200 },
    "sidi-yahya": { lat: 34.682, lng: -1.875, radius: 1200 },
    "al-andalus": { lat: 34.679, lng: -1.903, radius: 1000 },
    "al-massira": { lat: 34.679, lng: -1.911, radius: 1200 },
    "lazaret": { lat: 34.677, lng: -1.905, radius: 900 },
    "anoual": { lat: 34.674, lng: -1.906, radius: 900 },
    "medina": { lat: 34.679, lng: -1.909, radius: 800 },
    "al-boustane": { lat: 34.687, lng: -1.899, radius: 900 },
  },

  kenitra: {
    "plateau": { lat: 34.259, lng: -6.582, radius: 900 },
    "bir-rami": { lat: 34.276, lng: -6.558, radius: 1400 },
    "saknia": { lat: 34.250, lng: -6.561, radius: 1200 },
    "ouled-oujih": { lat: 34.252, lng: -6.563, radius: 1100 },
    "wifaq": { lat: 34.246, lng: -6.596, radius: 1100 },
    "maghreb-al-arabi": { lat: 34.246, lng: -6.570, radius: 1100 },
    "val-fleuri": { lat: 34.259, lng: -6.586, radius: 900 },
    "mehdia": { lat: 34.255, lng: -6.668, radius: 1400 },
    "ville-haute": { lat: 34.267, lng: -6.574, radius: 1000 },
  },

  tetouan: {
    "mhannech": { lat: 35.578, lng: -5.357, radius: 1000 },
    "moulay-el-mehdi": { lat: 35.579, lng: -5.369, radius: 900 },
    "el-bario-malaga": { lat: 35.569, lng: -5.365, radius: 900 },
    "jamaa-mezouak": { lat: 35.580, lng: -5.345, radius: 1200 },
    "medina": { lat: 35.573, lng: -5.364, radius: 800 },
    "sania-rmel": { lat: 35.577, lng: -5.326, radius: 1300 },
    "ziana": { lat: 35.575, lng: -5.373, radius: 900 },
  },

  safi: {
    "sidi-bouzid": { lat: 32.268, lng: -9.271, radius: 1300 },
    "medina": { lat: 32.295, lng: -9.238, radius: 900 },
    "hay-salam": { lat: 32.308, lng: -9.234, radius: 1100 },
    "hay-riad": { lat: 32.303, lng: -9.234, radius: 900 },
    "saknia": { lat: 32.287, lng: -9.233, radius: 900 },
    "zone-industrielle": { lat: 32.310, lng: -9.249, radius: 1400 },
    "cite-chabab": { lat: 32.292, lng: -9.245, radius: 900 },
  },

  temara: {
    "wifaq": { lat: 33.940, lng: -6.918, radius: 900 },
    "hay-mohammadi": { lat: 33.920, lng: -6.923, radius: 1100 },
    "massira": { lat: 33.929, lng: -6.905, radius: 1000 },
    "harhoura": { lat: 33.937, lng: -6.952, radius: 1400 },
    "mers-el-kheir": { lat: 33.830, lng: -6.968, radius: 1600 },
    "al-hana": { lat: 33.934, lng: -6.918, radius: 900 },
  },

  mohammedia: {
    "la-siesta": { lat: 33.720, lng: -7.347, radius: 1100 },
    "sablettes": { lat: 33.696, lng: -7.380, radius: 1200 },
    "al-alia": { lat: 33.687, lng: -7.383, radius: 1100 },
    "wafa": { lat: 33.693, lng: -7.382, radius: 900 },
    "riad-mohammedia": { lat: 33.699, lng: -7.355, radius: 1000 },
    "hay-assalam": { lat: 33.689, lng: -7.398, radius: 1200 },
    "manesmann": { lat: 33.709, lng: -7.393, radius: 900 },
    "mimosa": { lat: 33.708, lng: -7.384, radius: 900 },
    "centre-gare": { lat: 33.706, lng: -7.392, radius: 800 },
  },

  "el-jadida": {
    "cite-portugaise": { lat: 33.256, lng: -8.504, radius: 700 },
    "centre-port": { lat: 33.256, lng: -8.502, radius: 900 },
    "sidi-bouzid": { lat: 33.245, lng: -8.533, radius: 1300 },
    "hay-essalam": { lat: 33.250, lng: -8.506, radius: 900 },
    "hay-ennakhil": { lat: 33.253, lng: -8.503, radius: 900 },
    "hay-al-matar": { lat: 33.246, lng: -8.488, radius: 1100 },
    "mazagan": { lat: 33.281, lng: -8.564, radius: 2000 },
  },

  nador: {
    "corniche": { lat: 35.165, lng: -2.932, radius: 900 },
    "al-matar": { lat: 35.168, lng: -2.934, radius: 900 },
    "taouima": { lat: 35.119, lng: -2.929, radius: 1400 },
    "beni-ensar": { lat: 35.171, lng: -2.936, radius: 1400 },
    "el-hassani": { lat: 35.152, lng: -2.933, radius: 1200 },
    "selouane": { lat: 35.072, lng: -2.935, radius: 1600 },
  },

  "beni-mellal": {
    "hay-al-massira": { lat: 32.344, lng: -6.359, radius: 1200 },
    "hay-ennasr": { lat: 32.339, lng: -6.365, radius: 1100 },
    "hay-atlas": { lat: 32.332, lng: -6.375, radius: 1200 },
    "oulad-hamdane": { lat: 32.357, lng: -6.353, radius: 1500 },
    "cite-administratif": { lat: 32.338, lng: -6.361, radius: 900 },
    "gare-centre": { lat: 32.337, lng: -6.352, radius: 900 },
  },

  chefchaouen: {
    "medina": { lat: 35.168, lng: -5.266, radius: 600 },
    "souika": { lat: 35.168, lng: -5.265, radius: 600 },
    "el-onsar": { lat: 35.171, lng: -5.260, radius: 700 },
    "ras-el-ma": { lat: 35.170, lng: -5.255, radius: 700 },
    "sebbanin": { lat: 35.169, lng: -5.265, radius: 600 },
  },

  essaouira: {
    "medina": { lat: 31.512, lng: -9.769, radius: 800 },
    "diabat": { lat: 31.487, lng: -9.797, radius: 1200 },
    "ghazoua": { lat: 31.458, lng: -9.761, radius: 1500 },
    "azlef": { lat: 31.517, lng: -9.761, radius: 900 },
    "zone-industrielle": { lat: 31.533, lng: -9.720, radius: 1400 },
  },

  ouarzazate: {
    "taourirt": { lat: 30.932, lng: -6.909, radius: 800 },
    "ait-kdif": { lat: 30.931, lng: -6.887, radius: 900 },
    "tassoumaat": { lat: 30.924, lng: -6.892, radius: 1000 },
    "tabounte": { lat: 30.924, lng: -6.905, radius: 1200 },
    "hay-mohammadi": { lat: 30.926, lng: -6.888, radius: 900 },
    "centre-ville": { lat: 30.920, lng: -6.904, radius: 900 },
  },

  taroudant: {
    "medina": { lat: 30.471, lng: -8.877, radius: 900 },
    "hay-essalam": { lat: 30.465, lng: -8.878, radius: 1100 },
    "ouled-bounouna": { lat: 30.455, lng: -8.877, radius: 1100 },
    "hay-zerktouni": { lat: 30.466, lng: -8.859, radius: 1200 },
    "foum-lahcen": { lat: 30.475, lng: -8.867, radius: 1200 },
    "beni-ziad": { lat: 30.496, lng: -8.915, radius: 1800 },
  },
};

const slug = (s?: string) =>
  (s || "")
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // strip accents
    .replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export const getZoneGeo = (
  cityNameOrSlug?: string,
  zoneNameOrSlug?: string
): ZoneGeo => {
  const city = slug(cityNameOrSlug);
  const zone = slug(zoneNameOrSlug);
  const byCity = CITY_ZONES_GEO[city];
  if (byCity && byCity[zone]) return byCity[zone];
  // fallback to city center
  const center = CITY_CENTERS[city];
  return center || { lat: 31.6295, lng: -7.9811, radius: 2500 }; // default Marrakech
};
