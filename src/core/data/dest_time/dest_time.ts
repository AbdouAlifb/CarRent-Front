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
    color: '#4285F4'
  },
  {
    name: 'Rabat',
    description: 'Capital city, rich in culture',
    icon: 'fa-solid fa-building',
    color: '#EA4335'
  },
  {
    name: 'Fes',
    description: 'Historic and spiritual heart',
    icon: 'fa-solid fa-landmark',
    color: '#FBBC05'
  },
  {
    name: 'Marrakech',
    description: 'Vibrant souks and palaces',
    icon: 'fa-solid fa-mosque',
    color: '#34A853'
  },
  {
    name: 'Tangier',
    description: 'Gateway to Europe',
    icon: 'fa-solid fa-water',
    color: '#FF6D00'
  },
  {
    name: 'Agadir',
    description: 'Popular beach destination',
    icon: 'fa-solid fa-umbrella-beach',
    color: '#F06292'
  },
  {
    name: 'Meknes',
    description: 'Imperial city charm',
    icon: 'fa-solid fa-monument',
    color: '#8E24AA'
  },
  {
    name: 'Oujda',
    description: 'Eastern gateway city',
    icon: 'fa-solid fa-location-dot',
    color: '#00ACC1'
  },
  {
    name: 'Kenitra',
    description: 'Lively coastal city',
    icon: 'fa-solid fa-ship',
    color: '#FF7043'
  },
  {
    name: 'Tetouan',
    description: 'Spanish-influenced mountain town',
    icon: 'fa-solid fa-mountain',
    color: '#29B6F6'
  },
  {
    name: 'Safi',
    description: 'Famous for ceramics & fishing',
    icon: 'fa-solid fa-fish',
    color: '#66BB6A'
  },
  {
    name: 'Temara',
    description: 'Quiet coastal suburb',
    icon: 'fa-solid fa-tree',
    color: '#AB47BC'
  },
  {
    name: 'Mohammedia',
    description: 'Industrial and beach city',
    icon: 'fa-solid fa-industry',
    color: '#FFCA28'
  },
  {
    name: 'El Jadida',
    description: 'Portuguese fortress town',
    icon: 'fa-solid fa-fort-awesome',
    color: '#26A69A'
  },
  {
    name: 'Nador',
    description: 'Mediterranean port city',
    icon: 'fa-solid fa-anchor',
    color: '#EC407A'
  },
  {
    name: 'Beni Mellal',
    description: 'Mountain & agricultural center',
    icon: 'fa-solid fa-seedling',
    color: '#7CB342'
  },
  {
    name: 'Chefchaouen',
    description: 'Famous blue city',
    icon: 'fa-solid fa-palette',
    color: '#42A5F5'
  },
  {
    name: 'Essaouira',
    description: 'Windy Atlantic fortress',
    icon: 'fa-solid fa-wind',
    color: '#26C6DA'
  },
  {
    name: 'Ouarzazate',
    description: 'Gateway to the Sahara',
    icon: 'fa-solid fa-sun',
    color: '#FFA726'
  },
  {
    name: 'Taroudant',
    description: 'Mini Marrakech vibe',
    icon: 'fa-solid fa-mug-hot',
    color: '#EF6C00'
  }
];

export const timeOptions = [
  '00:00','00:30', '01:00','01:30', '02:00','02:30', '03:00','03:30', '04:00','04:30', '05:00','05:30',
  '06:00','06:30', '07:00','07:30', '08:00','08:30', '09:00','09:30', '10:00','10:30', '11:00','11:30',
  '12:00','12:30', '13:00','13:30', '14:00','14:30', '15:00','15:30', '16:00','16:30', '17:00','17:30',
  '18:00','18:30', '19:00','19:30', '20:00','20:30', '21:00','21:30', '22:00','22:30', '23:00', '23:30'
].map((time) => ({ value: time, label: time }));