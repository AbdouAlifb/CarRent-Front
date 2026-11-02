/**
 * Visual states for the experiences and auth pages beyond scripts/visual-states.mjs.
 * `experience-booked` drives the real flow: detail → Réserver → checkout → terms → pay → booked page.
 * The app runs with VITE_FIXED_TODAY=2026-10-23: the date strip starts on 12 nov., like the mockup.
 */
const SEL = 'date=2026-11-12&pack=agafay-p0&adults=2&children=0';

const clickVisible = (page, text) => page.locator('button:visible', { hasText: text }).first().click();

async function bookAgafay(page) {
  await page.getByRole('button', { name: /jeudi 12 novembre/ }).waitFor();
  await clickVisible(page, /^Réserver/);
  await page.waitForURL(/\/activities\/checkout\/agafay\?/);
  const terms = page.getByRole('checkbox', { name: /Conditions générales/ });
  await terms.check({ force: true });
  await clickVisible(page, /^Payer/);
  // P6: the shared card step (demo mode in the mock data source), then the booked page.
  await clickVisible(page, /^Pré-autoriser/);
  await page.waitForURL(/\/activities\/booking-success\//);
  await page.getByText('Paiement effectué').waitFor();
}

export const STATES = [
  {
    id: 'experience-booked',
    mockup: "c.root('exp'); c.openExp('agafay'); c.renderVals().bookExp()",
    app: '/activities/details/agafay',
    appSetup: async (page) => bookAgafay(page),
  },
  // Category route (`/activities/:categorySlug`): pre-selected category, so the search summary shows.
  {
    id: 'experiences-category',
    mockup: "c.root('exp'); c.setState({expCat:'Excursions & Désert'})",
    app: '/activities/excursions-desert',
  },
  // No mockup screen: compared with the vehicle checkout, whose patterns it follows.
  { id: 'experience-checkout', mockup: "c.openV('clio'); c.go('checkout')", app: `/activities/checkout/agafay?${SEL}` },
  {
    id: 'forgot-password-sent',
    mockup:
      "c.setState({authed:false}); c.openAuth('login'); c.setState({authMode:'sent', authMail:'ali@exemple.com'})",
    app: '/authentication/forgot-password?as=guest',
    appSetup: async (page) => {
      await page.getByLabel('E-mail *').fill('ali@exemple.com');
      await page.getByRole('button', { name: 'Envoyer le code' }).click();
      await page.getByText('boîte mail.').waitFor();
    },
  },
  {
    id: 'reset-password',
    mockup: "c.setState({authed:false}); c.openAuth('login'); c.setState({authMode:'reset'})",
    app: '/authentication/reset-password?as=guest',
  },
  {
    id: 'sign-up-options',
    mockup: "c.setState({authed:false}); c.openAuth('register')",
    app: '/authentication/register?as=guest&step=options',
  },
];
