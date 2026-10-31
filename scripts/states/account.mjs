/**
 * Extra visual states for the account pages (trips tabs, guest profile and messages, the messages list
 * on mobile) and the partner page's guest and FAQ variants.
 */
export const STATES = [
  {
    id: 'trips-done',
    mockup: "c.root('trips'); c.setState({tripsTab:'done'})",
    app: '/user/reservationsHistory?tab=done',
  },
  {
    id: 'trips-cart',
    mockup: "c.root('trips'); c.setState({tripsTab:'cart'})",
    app: '/user/reservationsHistory?tab=cart',
  },
  {
    id: 'trips-cart-empty',
    mockup: "c.root('trips'); c.setState({tripsTab:'cart', cartGone:true})",
    app: '/user/reservationsHistory?tab=cart',
    appSetup: async (p) => {
      await p.getByRole('button', { name: 'Retirer' }).click();
      await p.getByText('Aucun paiement en attente').waitFor();
    },
  },
  {
    id: 'profile-guest',
    mockup: "c.setState({authed:false}); c.root('profile')",
    app: '/user/user-profile/profile?as=guest',
  },
  { id: 'messages-list', mockup: "c.go('messages',{thread:null})", app: '/user/user-messages', full: false },
  {
    id: 'messages-guest',
    mockup: "c.setState({authed:false}); c.go('messages')",
    app: '/user/user-messages?as=guest',
    full: false,
  },
  { id: 'partner-guest', mockup: "c.setState({authed:false}); c.go('partner')", app: '/join-us?as=guest' },
];
