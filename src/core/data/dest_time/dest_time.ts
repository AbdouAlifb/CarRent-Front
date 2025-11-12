// destinations.ts

export interface Destination {
  value: string;        // slug
  name: string;         // back-compat for legacy code
  label: string;        // display name
  description: string;
  icon: string;         // Font Awesome class
  iconColor: string;    // deep/strong icon color
  iconBg: string;       // light pastel bg for icon container
  color: string;        // alias of iconColor (back-compat)
}
export type Zone = { label: string; value: string };
export const cities: Destination[] = [
  {
    value: 'casablanca',
    name: 'Casablanca',
    label: 'Casablanca',
    description: 'Economic capital of Morocco',
    icon: 'fa-solid fa-city',
    iconColor: '#0E7490',
    iconBg: '#DFF6FA',
    color: '#0E7490',
  },
  {
    value: 'rabat',
    name: 'Rabat',
    label: 'Rabat',
    description: 'Capital city, rich in culture',
    icon: 'fa-solid fa-building',
    iconColor: '#1E40AF',
    iconBg: '#E0E7FF',
    color: '#1E40AF',
  },
  {
    value: 'fes',
    name: 'Fes',
    label: 'Fes',
    description: 'Historic and spiritual heart',
    icon: 'fa-solid fa-landmark',
    iconColor: '#B45309',
    iconBg: '#FFF1D6',
    color: '#B45309',
  },
  {
    value: 'marrakech',
    name: 'Marrakech',
    label: 'Marrakech',
    description: 'Vibrant souks and palaces',
    icon: 'fa-solid fa-mosque',
    iconColor: '#B91C1C',
    iconBg: '#FEE2E2',
    color: '#B91C1C',
  },
  {
    value: 'tangier',
    name: 'Tangier',
    label: 'Tangier',
    description: 'Gateway to Europe',
    icon: 'fa-solid fa-water',
    iconColor: '#1D4ED8',
    iconBg: '#DBEAFE',
    color: '#1D4ED8',
  },
  {
    value: 'agadir',
    name: 'Agadir',
    label: 'Agadir',
    description: 'Popular beach destination',
    icon: 'fa-solid fa-umbrella-beach',
    iconColor: '#C27803',
    iconBg: '#FEF3C7',
    color: '#C27803',
  },
  {
    value: 'meknes',
    name: 'Meknes',
    label: 'Meknes',
    description: 'Imperial city charm',
    icon: 'fa-solid fa-monument',
    iconColor: '#4D7C0F',
    iconBg: '#F0F8E9',
    color: '#4D7C0F',
  },
  {
    value: 'oujda',
    name: 'Oujda',
    label: 'Oujda',
    description: 'Eastern gateway city',
    icon: 'fa-solid fa-location-dot',
    iconColor: '#C2410C',
    iconBg: '#FFEDE5',
    color: '#C2410C',
  },
  {
    value: 'kenitra',
    name: 'Kenitra',
    label: 'Kenitra',
    description: 'Lively coastal city',
    icon: 'fa-solid fa-ship',
    iconColor: '#166534',
    iconBg: '#D1FAE5',
    color: '#166534',
  },
  {
    value: 'tetouan',
    name: 'Tetouan',
    label: 'Tetouan',
    description: 'Spanish-influenced mountain town',
    icon: 'fa-solid fa-mountain',
    iconColor: '#0F6CBD',
    iconBg: '#E6F4FF',
    color: '#0F6CBD',
  },
  {
    value: 'safi',
    name: 'Safi',
    label: 'Safi',
    description: 'Famous for ceramics & fishing',
    icon: 'fa-solid fa-fish',
    iconColor: '#0E7490',
    iconBg: '#E0F7FA',
    color: '#0E7490',
  },
  {
    value: 'temara',
    name: 'Temara',
    label: 'Temara',
    description: 'Quiet coastal suburb',
    icon: 'fa-solid fa-tree',
    iconColor: '#14532D',
    iconBg: '#E7F6EA',
    color: '#14532D',
  },
  {
    value: 'mohammedia',
    name: 'Mohammedia',
    label: 'Mohammedia',
    description: 'Industrial and beach city',
    icon: 'fa-solid fa-industry',
    iconColor: '#0D9488',
    iconBg: '#E0F2F1',
    color: '#0D9488',
  },
  {
    value: 'el-jadida',
    name: 'El Jadida',
    label: 'El Jadida',
    description: 'Portuguese fortress town',
    icon: 'fa-brands fa-fort-awesome',
    iconColor: '#0369A1',
    iconBg: '#E0F2FE',
    color: '#0369A1',
  },
  {
    value: 'nador',
    name: 'Nador',
    label: 'Nador',
    description: 'Mediterranean port city',
    icon: 'fa-solid fa-anchor',
    iconColor: '#1E3A8A',
    iconBg: '#DBEAFE',
    color: '#1E3A8A',
  },
  {
    value: 'beni-mellal',
    name: 'Beni Mellal',
    label: 'Beni Mellal',
    description: 'Mountain & agricultural center',
    icon: 'fa-solid fa-seedling',
    iconColor: '#3F6212',
    iconBg: '#ECFDF5',
    color: '#3F6212',
  },
  {
    value: 'chefchaouen',
    name: 'Chefchaouen',
    label: 'Chefchaouen',
    description: 'Famous blue city',
    icon: 'fa-solid fa-palette',
    iconColor: '#1E40AF',
    iconBg: '#E0E7FF',
    color: '#1E40AF',
  },
  {
    value: 'essaouira',
    name: 'Essaouira',
    label: 'Essaouira',
    description: 'Windy Atlantic fortress',
    icon: 'fa-solid fa-wind',
    iconColor: '#075985',
    iconBg: '#E0F2FE',
    color: '#075985',
  },
  {
    value: 'ouarzazate',
    name: 'Ouarzazate',
    label: 'Ouarzazate',
    description: 'Gateway to the Sahara',
    icon: 'fa-solid fa-sun',
    iconColor: '#9A3412',
    iconBg: '#FFF1E6',
    color: '#9A3412',
  },
  {
    value: 'taroudant',
    name: 'Taroudant',
    label: 'Taroudant',
    description: 'Mini Marrakech vibe',
    icon: 'fa-solid fa-mug-hot',
    iconColor: '#7C2D12',
    iconBg: '#FFEDE6',
    color: '#7C2D12',
  },
  {
  value: 'laayoune',
  name: 'Laâyoune',
  label: 'Laâyoune',
  description: 'Capital of the Moroccan Sahara',
  icon: 'fa-solid fa-sun',
  iconColor: '#B45309',
  iconBg: '#FFF1D6',
  color: '#B45309',
},
{
  value: 'dakhla',
  name: 'Dakhla',
  label: 'Dakhla',
  description: 'Atlantic lagoon & kitesurf hub',
  icon: 'fa-solid fa-water',
  iconColor: '#1D4ED8',
  iconBg: '#DBEAFE',
  color: '#1D4ED8',
},
{
  value: 'boujdour',
  name: 'Boujdour',
  label: 'Boujdour',
  description: 'Coastal city of the Sahara',
  icon: 'fa-solid fa-ship',
  iconColor: '#0E7490',
  iconBg: '#DFF6FA',
  color: '#0E7490',
},
{
  value: 'smara',
  name: 'Smara',
  label: 'Smara',
  description: 'Oasis gateway to the desert',
  icon: 'fa-solid fa-mountain',
  iconColor: '#7C2D12',
  iconBg: '#FFEDE6',
  color: '#7C2D12',
},
];
export const CITY_ZONES: Record<string, Zone[]> = {
  // ——— CASABLANCA ———
  casablanca: [
    { label: "Anfa", value: "anfa" },
    { label: "Aïn Diab", value: "ain-diab" },
    { label: "Bourgogne", value: "bourgogne" },
    { label: "Racine", value: "racine" },
    { label: "Gauthier", value: "gauthier" },
    { label: "Maârif", value: "maarif" },
    { label: "Maârif Extension", value: "maarif-extension" },
    { label: "Californie", value: "californie" },
    { label: "Beauséjour", value: "beausejour" },
    { label: "Oasis", value: "oasis" },
    { label: "Aïn Chock", value: "ain-chock" },
    { label: "Hay Hassani", value: "hay-hassani" },
    { label: "Oulfa", value: "oulfa" },
    { label: "Sidi Maarouf", value: "sidi-maarouf" },
    { label: "Sidi Othmane", value: "sidi-othmane" },
    { label: "Ben M'Sick", value: "ben-msick" },
    { label: "Sbata", value: "sbata" },
    { label: "Derb Sultan", value: "derb-sultan" },
    { label: "Mers Sultan", value: "mers-sultan" },
    { label: "Roches Noires", value: "roches-noires" },
    { label: "Aïn Sebaâ", value: "ain-sebaa" },
    { label: "Sidi Bernoussi", value: "sidi-bernoussi" },
    { label: "La Corniche", value: "corniche" },
    { label: "Ancienne Médina", value: "ancienne-medina" },
    { label: "Port / Marina", value: "port-marina" },
    { label: "Zenata (axe)", value: "zenata" },
  ],

  // ——— RABAT ———
  rabat: [
    { label: "Agdal", value: "agdal" },
    { label: "Hay Riad", value: "hay-riad" },
    { label: "Souissi", value: "souissi" },
    { label: "Hassan", value: "hassan" },
    { label: "Océan", value: "ocean" },
    { label: "Yacoub El Mansour", value: "yacoub-el-mansour" },
    { label: "Akkari", value: "akkari" },
    { label: "Médina", value: "medina" },
    { label: "Les Orangers", value: "les-orangers" },
    { label: "Aviation", value: "aviation" },
    { label: "Diour Jamaa", value: "diour-jamaa" },
    { label: "El Irfane / Universités", value: "el-irfane" },
  ],

  // ——— FÈS ———
  fes: [
    { label: "Fès el-Bali (Médina)", value: "fes-el-bali" },
    { label: "Fès Jdid", value: "fes-jdid" },
    { label: "Ville Nouvelle", value: "ville-nouvelle" },
    { label: "Zouagha", value: "zouagha" },
    { label: "Saïs", value: "sais" },
    { label: "Narjiss", value: "narjiss" },
    { label: "Mont Fleuri", value: "mont-fleuri" },
    { label: "Agdal (Fès)", value: "agdal-fes" },
    { label: "Aïn Smen", value: "ain-smen" },
    { label: "Andalous", value: "andalous" },
  ],

  // ——— MARRAKECH ———
  marrakech: [
    { label: "Guéliz", value: "gueliz" },
    { label: "Hivernage", value: "hivernage" },
    { label: "Médina", value: "medina" },
    { label: "M’Hamid", value: "mhamid" },
    { label: "Sidi Ghanem (indus.)", value: "sidi-ghanem" },
    { label: "Targa", value: "targa" },
    { label: "Massira", value: "massira" },
    { label: "Agdal", value: "agdal" },
    { label: "Sidi Youssef Ben Ali", value: "syba" },
    { label: "Daoudiate", value: "daoudiate" },
    { label: "Amerchich", value: "amerchich" },
    { label: "Bab Doukkala", value: "bab-doukkala" },
    { label: "Sidi Mimoun", value: "sidi-mimoun" },
    { label: "Menara / Aéroport", value: "menara" },
    { label: "Palmeraie (axe)", value: "palmeraie" },
    { label: "Bab El Khemis", value: "bab-el-khemis" },
    { label: "Semlalia", value: "semlalia" },
  ],

  // ——— TANGIER ———
  tangier: [
    { label: "Malabata", value: "malabata" },
    { label: "Marshan", value: "marshan" },
    { label: "Iberia", value: "iberia" },
    { label: "Boubana", value: "boubana" },
    { label: "Achakkar / Plages", value: "achakkar" },
    { label: "Kasbah", value: "kasbah" },
    { label: "Médina", value: "medina" },
    { label: "Charf", value: "charf" },
    { label: "Charf Souani", value: "charf-souani" },
    { label: "Moghogha", value: "moghogha" },
    { label: "Gzenaya (aéroport)", value: "gzenaya" },
    { label: "Dradeb", value: "dradeb" },
    { label: "Castilla", value: "castilla" },
  ],

  // ——— AGADIR ———
  agadir: [
    { label: "Founty / Baie des Palmiers", value: "founty" },
    { label: "Marina", value: "marina" },
    { label: "Talborjt", value: "talborjt" },
    { label: "Hay Essalam", value: "hay-essalam" },
    { label: "Dakhla (Agadir)", value: "dakhla" },
    { label: "Bensergao", value: "bensergao" },
    { label: "Tikiouine", value: "tikiouine" },
    { label: "Hay Mohammadi (Agadir)", value: "hay-mohammadi" },
    { label: "Anza", value: "anza" },
    { label: "Cité Suisse", value: "cite-suisse" },
  ],

  // ——— MEKNÈS ———
  meknes: [
    { label: "Hamria (centre)", value: "hamria" },
    { label: "Ville Nouvelle", value: "ville-nouvelle" },
    { label: "Médina", value: "medina" },
    { label: "Marjane / Toulal", value: "marjane-toulal" },
    { label: "Ouislane", value: "ouislane" },
    { label: "Sidi Bouzekri", value: "sidi-bouzekri" },
    { label: "Beni M'Hamed", value: "beni-mhamed" },
    { label: "Aïn Sloughi", value: "ain-sloughi" },
    { label: "Al Ismaïlia", value: "al-ismailia" },
  ],

  // ——— OUJDA ———
  oujda: [
    { label: "Hay Al Qods", value: "hay-al-qods" },
    { label: "Sidi Yahya", value: "sidi-yahya" },
    { label: "Al Andalus", value: "al-andalus" },
    { label: "Al Massira", value: "al-massira" },
    { label: "Lazaret", value: "lazaret" },
    { label: "Anoual / Anoual", value: "anoual" },
    { label: "Médina", value: "medina" },
    { label: "Al Boustane", value: "al-boustane" },
  ],

  // ——— KÉNITRA ———
  kenitra: [
    { label: "Plateau", value: "plateau" },
    { label: "Bir Rami (Est/Ouest)", value: "bir-rami" },
    { label: "Saknia", value: "saknia" },
    { label: "Ouled Oujih", value: "ouled-oujih" },
    { label: "Wifaq", value: "wifaq" },
    { label: "Maghreb Al Arabi", value: "maghreb-al-arabi" },
    { label: "Val Fleuri", value: "val-fleuri" },
    { label: "Mehdia (plage/axe)", value: "mehdia" },
    { label: "Ville Haute", value: "ville-haute" },
  ],

  // ——— TÉTOUAN ———
  tetouan: [
    { label: "M'hannech I/II", value: "mhannech" },
    { label: "Moulay El Mehdi", value: "moulay-el-mehdi" },
    { label: "El Bario Malága", value: "el-bario-malaga" },
    { label: "Jamaa Mezouak", value: "jamaa-mezouak" },
    { label: "Médina (El Blad)", value: "medina" },
    { label: "Sania Rmel (aéroport)", value: "sania-rmel" },
    { label: "Ziana / Boulevard", value: "ziana" },
  ],

  // ——— SAFI ———
  safi: [
    { label: "Sidi Bouzid (plage)", value: "sidi-bouzid" },
    { label: "Médina / Ksar El Bahr", value: "medina" },
    { label: "Hay Salam", value: "hay-salam" },
    { label: "Hay Riad", value: "hay-riad" },
    { label: "Saknia", value: "saknia" },
    { label: "Zone Industrielle", value: "zone-industrielle" },
    { label: "Cité Chabab", value: "cite-chabab" },
  ],

  // ——— TÉMARA ———
  temara: [
    { label: "Wifaq", value: "wifaq" },
    { label: "Hay Mohammadi (Témara)", value: "hay-mohammadi" },
    { label: "Massira", value: "massira" },
    { label: "Harhoura (plages)", value: "harhoura" },
    { label: "Mers El Kheir (axe)", value: "mers-el-kheir" },
    { label: "Al Hana", value: "al-hana" },
  ],

  // ——— MOHAMMEDIA ———
  mohammedia: [
    { label: "La Siesta", value: "la-siesta" },
    { label: "Sablettes", value: "sablettes" },
    { label: "Al Alia", value: "al-alia" },
    { label: "Wafa", value: "wafa" },
    { label: "Riad Mohammedia", value: "riad-mohammedia" },
    { label: "Hay Assalam", value: "hay-assalam" },
    { label: "Manesmann", value: "manesmann" },
    { label: "Mimosa", value: "mimosa" },
    { label: "Centre / Gare", value: "centre-gare" },
  ],

  // ——— EL JADIDA ———
  "el-jadida": [
    { label: "Cité Portugaise (Médina)", value: "cite-portugaise" },
    { label: "Centre / Port", value: "centre-port" },
    { label: "Sidi Bouzid (plage)", value: "sidi-bouzid" },
    { label: "Hay Essalam", value: "hay-essalam" },
    { label: "Hay Ennakhil", value: "hay-ennakhil" },
    { label: "Hay Al Matar", value: "hay-al-matar" },
    { label: "Mazagan (axe)", value: "mazagan" },
  ],

  // ——— NADOR ———
  nador: [
    { label: "Corniche / Marina", value: "corniche" },
    { label: "Al Matar", value: "al-matar" },
    { label: "Taouima", value: "taouima" },
    { label: "Beni Ensar (port/axe)", value: "beni-ensar" },
    { label: "El Hassani", value: "el-hassani" },
    { label: "Selouane (axe)", value: "selouane" },
  ],

  // ——— BENI MELLAL ———
  "beni-mellal": [
    { label: "Hay Al Massira", value: "hay-al-massira" },
    { label: "Hay Ennasr / Ennasim", value: "hay-ennasr" },
    { label: "Hay Atlas", value: "hay-atlas" },
    { label: "Oulad Hamdane", value: "oulad-hamdane" },
    { label: "Cité Administratif", value: "cite-administratif" },
    { label: "Gare / Centre", value: "gare-centre" },
  ],

  // ——— CHEFCHAOUEN ———
  chefchaouen: [
    { label: "Médina / Outa El Hammam", value: "medina" },
    { label: "Souika", value: "souika" },
    { label: "El Onsar", value: "el-onsar" },
    { label: "Ras El Ma", value: "ras-el-ma" },
    { label: "Sebbanin", value: "sebbanin" },
  ],

  // ——— ESSAOUIRA ———
  essaouira: [
    { label: "Médina", value: "medina" },
    { label: "Diabat (golf/plage)", value: "diabat" },
    { label: "Ghazoua (axe)", value: "ghazoua" },
    { label: "Azlef", value: "azlef" },
    { label: "Quartier Industriel", value: "zone-industrielle" },
  ],

  // ——— OUARZAZATE ———
  ouarzazate: [
    { label: "Taourirt (kasbah)", value: "taourirt" },
    { label: "Aït Kdif", value: "ait-kdif" },
    { label: "Tassoumaat", value: "tassoumaat" },
    { label: "Tabounte", value: "tabounte" },
    { label: "Hay Mohammadi", value: "hay-mohammadi" },
    { label: "Centre Ville", value: "centre-ville" },
  ],

  // ——— TAROUDANT ———
  taroudant: [
    { label: "Médina / Remparts", value: "medina" },
    { label: "Hay Essalam", value: "hay-essalam" },
    { label: "Ouled Bounouna", value: "ouled-bounouna" },
    { label: "Hay Zerktouni", value: "hay-zerktouni" },
    { label: "Foum Lahcen", value: "foum-lahcen" },
    { label: "Douar Beni Ziad (axe)", value: "beni-ziad" },
  ],
  laayoune: [
  { label: 'Médina / Centre', value: 'medina' },
  { label: 'Maatalla', value: 'maatalla' },
  { label: 'Hay Al Qods', value: 'hay-al-qods' },
  { label: 'Hay El Wahda', value: 'hay-el-wahda' },
  { label: 'Aéroport Hassan I', value: 'aeroport-hassan-i' },
  { label: 'Port / Plage', value: 'port-plage' },
],

dakhla: [
  { label: 'Centre Ville', value: 'centre-ville' },
  { label: 'Oum Labouir', value: 'oum-labouir' },
  { label: 'Foum El Bouir (spot)', value: 'foum-el-bouir' },
  { label: 'PK25 / Lassarga (axe)', value: 'pk25-lassarga' },
  { label: 'Aéroport', value: 'aeroport' },
  { label: 'Al Massira', value: 'al-massira' },
],

boujdour: [
  { label: 'Centre', value: 'centre' },
  { label: 'Quartier Industriel', value: 'quartier-industriel' },
  { label: 'Port', value: 'port' },
  { label: 'Hay Al Qods', value: 'hay-al-qods' },
  { label: 'Avenue Hassan II', value: 'avenue-hassan-ii' },
],

smara: [
  { label: 'Centre / Médina', value: 'centre-medina' },
  { label: 'Hay Al Wifaq', value: 'hay-al-wifaq' },
  { label: 'Hay As-Salam', value: 'hay-as-salam' },
  { label: 'Hay An-Nahda', value: 'hay-an-nahda' },
  { label: 'Zone Industrielle', value: 'zone-industrielle' },
],
};

// tiny helper
export const getZonesForCity = (cityValue: string): Zone[] =>
  CITY_ZONES[cityValue] ?? [];

export const timeOptions = [
  '00:00','00:30', '01:00','01:30', '02:00','02:30', '03:00','03:30', '04:00','04:30', '05:00','05:30',
  '06:00','06:30', '07:00','07:30', '08:00','08:30', '09:00','09:30', '10:00','10:30', '11:00','11:30',
  '12:00','12:30', '13:00','13:30', '14:00','14:30', '15:00','15:30', '16:00','16:30', '17:00','17:30',
  '18:00','18:30', '19:00','19:30', '20:00','20:30', '21:00','21:30', '22:00','22:30', '23:00', '23:30'
].map((time) => ({ value: time, label: time }));
