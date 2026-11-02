/**
 * Visual states of the content pages (P14). The mockup has no terms, privacy, about, FAQ or contact screen:
 * the mockup side shows the partner page, whose parts these pages reuse (page header, `.faq` accordion,
 * `.pt-form` panel, `.pt-why` tiles, `.partner` panel). The legacy texts are longer than any mockup copy, so
 * the pixel score is not meaningful here: the check is that the layout holds (desktop and mobile).
 */
const PARTNER = "c.go('partner')";

export const STATES = [
  { id: 'content-terms', mockup: PARTNER, app: '/pages/terms-condition' },
  { id: 'content-privacy', mockup: PARTNER, app: '/pages/privacy-policy' },
  { id: 'content-about', mockup: PARTNER, app: '/pages/aboutUs' },
  { id: 'content-faq', mockup: PARTNER, app: '/pages/faq' },
  { id: 'content-contact', mockup: PARTNER, app: '/contact-us' },
  {
    id: 'content-contact-sent',
    mockup: "c.go('partner'); c.setState({ptSent:true})",
    app: '/contact-us',
    full: false,
    appSetup: async (page) => {
      await page.getByLabel('Téléphone').fill('+212 600 000 000');
      await page.getByLabel('Sujet *').selectOption('Problème de paiement');
      await page.getByLabel('Message *').fill('Ma carte a été refusée au paiement.');
      await page.getByRole('button', { name: /Envoyer le message/ }).click();
      await page.getByRole('heading', { name: 'Message reçu' }).scrollIntoViewIfNeeded();
    },
  },
];
