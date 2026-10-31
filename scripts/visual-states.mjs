/**
 * States compared by scripts/visual-compare.mjs.
 * - `mockup`: JS run in the mockup with `c = window.__dc` (see design/README.md)
 * - `app`: the app URL; `appSetup(page, viewport)` performs clicks to reach the same state
 * - `full: false` captures the viewport only (dialogs); `only` limits to one viewport
 * The app runs with VITE_FIXED_TODAY=2026-10-23, the mockup's clock: the default search is 13 → 17 nov.
 */
const Q = 'city=Marrakech&type=car&startDate=2026-11-13&returnDate=2026-11-17&pickupTime=10%3A00&returnTime=10%3A00';

export const STATES = [
  { id: 'home', mockup: '', app: '/' },
  {
    id: 'vehicle-search',
    mockup: "c.setState({open:'search'})",
    app: '/',
    full: false,
    appSetup: async (p) =>
      p
        .getByRole('button', { name: /Rechercher|Modifier la recherche|Où/ })
        .first()
        .click(),
  },
  { id: 'results', mockup: "c.go('results',{cat:'Toutes'})", app: `/listings/listing-grid?${Q}` },
  {
    id: 'results-filters',
    mockup: "c.go('results',{cat:'Toutes'}); c.setState({open:'filters'})",
    app: `/listings/listing-grid?${Q}`,
    full: false,
    only: 'mobile',
    appSetup: async (p) => p.getByRole('button', { name: 'Filtres' }).first().click(),
  },
  { id: 'vehicle', mockup: "c.openV('clio')", app: `/listings/listing-details/clio?${Q}` },
  { id: 'checkout', mockup: "c.openV('clio'); c.go('checkout')", app: `/pages/booking-detail/clio?${Q}` },
  {
    id: 'checkout-guest',
    mockup: "c.setState({authed:false}); c.openV('clio'); c.go('checkout')",
    app: `/pages/booking-detail/clio?${Q}&as=guest`,
  },
  { id: 'trips', mockup: "c.root('trips')", app: '/user/reservationsHistory' },
  {
    id: 'trips-guest',
    mockup: "c.setState({authed:false}); c.root('trips')",
    app: '/user/reservationsHistory?as=guest',
  },
  { id: 'favourites', mockup: "c.root('favs')", app: '/user/user-wishlist' },
  { id: 'profile', mockup: "c.root('profile')", app: '/user/user-profile/profile' },
  {
    id: 'account-menu',
    mockup: "c.setState({open:'acc'})",
    app: '/',
    full: false,
    only: 'desktop',
    appSetup: async (p) => p.getByRole('button', { name: 'Menu du compte' }).click(),
  },
  {
    id: 'messages',
    mockup: "c.go('messages',{thread:'support', read:['support']})",
    app: '/user/user-messages?thread=support',
    full: false,
  },
  { id: 'experiences', mockup: "c.root('exp')", app: '/activities' },
  {
    id: 'experience-search',
    mockup: "c.root('exp'); c.setState({open:'expSearch'})",
    app: '/activities',
    full: false,
    appSetup: async (p) =>
      p
        .getByRole('button', { name: /Rechercher une expérience|Où/ })
        .first()
        .click(),
  },
  { id: 'experience-detail', mockup: "c.root('exp'); c.openExp('agafay')", app: '/activities/details/agafay' },
  { id: 'sign-in', mockup: "c.setState({authed:false}); c.openAuth('login')", app: '/authentication/login?as=guest' },
  {
    id: 'sign-in-email',
    mockup: "c.setState({authed:false}); c.openAuth('login','email')",
    app: '/authentication/login?as=guest&step=email',
  },
  {
    id: 'sign-up',
    mockup: "c.setState({authed:false}); c.openAuth('register','email')",
    app: '/authentication/register?as=guest',
  },
  {
    id: 'forgot-password',
    mockup: "c.setState({authed:false}); c.openAuth('login'); c.setState({authMode:'forgot'})",
    app: '/authentication/forgot-password?as=guest',
  },
  { id: 'partner', mockup: "c.go('partner')", app: '/join-us' },
];
