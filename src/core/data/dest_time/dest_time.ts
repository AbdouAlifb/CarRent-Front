export interface Destination {
  value: string;
  label: string;
  description: string;
  icon: string;
}

export const cities = [
  //   {
  //   name: 'Nearby',
  //   description: 'Find what is around you',
  //   icon: 'fa fa-location-arrow',
  //   color: '#b7d2edff'
  // },
  {
    name: 'Casablanca',
    description: 'Economic capital of Morocco',
    icon: 'fa-solid fa-city',
    color: '#065A2B'
  },
  {
    name: 'Rabat',
    description: 'Capital city, rich in culture',
    icon: 'fa-solid fa-building',
    color: '#065A2B'
  },
  {
    name: 'Fes',
    description: 'Historic and spiritual heart',
    icon: 'fa-solid fa-landmark',
    color: '#065A2B'
  },
  {
    name: 'Marrakech',
    description: 'Vibrant souks and palaces',
    icon: 'fa-solid fa-mosque',
    color: '#065A2B'
  },
  {
    name: 'Tangier',
    description: 'Gateway to Europe',
    icon: 'fa-solid fa-water',
    color: '#065A2B'
  },
  {
    name: 'Agadir',
    description: 'Popular beach destination',
    icon: 'fa-solid fa-umbrella-beach',
    color: '#065A2B'
  },
  {
    name: 'Meknes',
    description: 'Imperial city charm',
    icon: 'fa-solid fa-monument',
    color: '#065A2B'
  },
  {
    name: 'Oujda',
    description: 'Eastern gateway city',
    icon: 'fa-solid fa-location-dot',
    color: '#065A2B'
  },
  {
    name: 'Kenitra',
    description: 'Lively coastal city',
    icon: 'fa-solid fa-ship',
    color: '#065A2B'
  },
  {
    name: 'Tetouan',
    description: 'Spanish-influenced mountain town',
    icon: 'fa-solid fa-mountain',
    color: '#065A2B'
  },
  {
    name: 'Safi',
    description: 'Famous for ceramics & fishing',
    icon: 'fa-solid fa-fish',
    color: '#065A2B'
  },
  {
    name: 'Temara',
    description: 'Quiet coastal suburb',
    icon: 'fa-solid fa-tree',
    color: '#065A2B'
  },
  {
    name: 'Mohammedia',
    description: 'Industrial and beach city',
    icon: 'fa-solid fa-industry',
    color: '#065A2B'
  },
  {
    name: 'El Jadida',
    description: 'Portuguese fortress town',
    icon: 'fa-solid fa-fort-awesome',
    color: '#065A2B'
  },
  {
    name: 'Nador',
    description: 'Mediterranean port city',
    icon: 'fa-solid fa-anchor',
    color: '#065A2B'
  },
  {
    name: 'Beni Mellal',
    description: 'Mountain & agricultural center',
    icon: 'fa-solid fa-seedling',
    color: '#065A2B'
  },
  {
    name: 'Chefchaouen',
    description: 'Famous blue city',
    icon: 'fa-solid fa-palette',
    color: '#065A2B'
  },
  {
    name: 'Essaouira',
    description: 'Windy Atlantic fortress',
    icon: 'fa-solid fa-wind',
    color: '#065A2B'
  },
  {
    name: 'Ouarzazate',
    description: 'Gateway to the Sahara',
    icon: 'fa-solid fa-sun',
    color: '#065A2B'
  },
  {
    name: 'Taroudant',
    description: 'Mini Marrakech vibe',
    icon: 'fa-solid fa-mug-hot',
    color: '#065A2B'
  }
];

export const timeOptions = [
  '00:00','00:30', '01:00','01:30', '02:00','02:30', '03:00','03:30', '04:00','04:30', '05:00','05:30',
  '06:00','06:30', '07:00','07:30', '08:00','08:30', '09:00','09:30', '10:00','10:30', '11:00','11:30',
  '12:00','12:30', '13:00','13:30', '14:00','14:30', '15:00','15:30', '16:00','16:30', '17:00','17:30',
  '18:00','18:30', '19:00','19:30', '20:00','20:30', '21:00','21:30', '22:00','22:30', '23:00', '23:30'
].map((time) => ({ value: time, label: time }));