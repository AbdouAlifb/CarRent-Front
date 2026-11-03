/** Extra visual states for the vehicles home, results and favourites (see scripts/visual-states.mjs). */
const Q = 'city=Marrakech&type=car&startDate=2026-11-13&returnDate=2026-11-17&pickupTime=10%3A00&returnTime=10%3A00';

export const STATES = [
  // The mockup's filter sheet stays off-screen (its page wrapper animation traps the fixed sheet); lifting the
  // animation shows the sheet as designed, to compare its styling with the app.
  {
    id: 'results-filters-sheet',
    mockup:
      "c.go('results',{cat:'Toutes'}); c.setState({open:'filters'}); setTimeout(() => { document.querySelector('.pg').style.animation = 'none'; }, 50)",
    app: `/listings/listing-grid?${Q}`,
    full: false,
    only: 'mobile',
    appSetup: async (p) => p.getByRole('button', { name: 'Filtres' }).first().click(),
  },
  {
    id: 'results-empty',
    mockup: "c.go('results',{cat:'Sport'}); c.setState({freeDel:true})",
    app: `/listings/listing-grid?${Q}&category=Sport&freeDelivery=1`,
  },
  {
    id: 'results-motos',
    mockup: "c.go('results',{cat:'Toutes', tab:'motos'})",
    app: `/listings/listing-grid?${Q.replace('type=car', 'type=moto')}`,
  },
  { id: 'favourites-guest', mockup: "c.setState({authed:false}); c.root('favs')", app: '/user/user-wishlist?as=guest' },
];
