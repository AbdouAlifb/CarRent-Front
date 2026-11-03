/**
 * Visual states for the booking confirmation (screens 08 and 09), reached through the real flow:
 * open the checkout, accept the terms, pre-authorise, confirm the (demo) card step, then wait for the confirmation page.
 * The mock agency confirms ~6.5 s after the request (the page polls every 2 s).
 */
const Q = 'city=Marrakech&type=car&startDate=2026-11-13&returnDate=2026-11-17&pickupTime=10%3A00&returnTime=10%3A00';
const CHECKOUT = `/pages/booking-detail/clio?${Q}`;

async function pay(page) {
  const terms = page.getByRole('checkbox', { name: /Conditions générales/ });
  if (!(await terms.isChecked())) await terms.check({ force: true });
  await page.locator('button:visible', { hasText: 'Pré-autoriser' }).first().click();
  // The card step (demo provider in mock mode): confirm in the sheet.
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Pré-autoriser/ })
    .click();
  await page.waitForURL(/\/pages\/booking-success\?id=/);
  await page.getByText('Demande reçue').waitFor();
}

export const STATES = [
  {
    id: 'confirmation-pending',
    mockup: "c.openV('clio'); c.go('checkout'); c.doPay()",
    app: CHECKOUT,
    appSetup: async (page) => pay(page),
  },
  {
    id: 'confirmation-confirmed',
    mockup: "c.openV('clio'); c.go('checkout'); c.doPay(); c.setState({confirmed:true})",
    app: CHECKOUT,
    appSetup: async (page) => {
      await pay(page);
      await page.getByText('C’est confirmé').waitFor({ timeout: 15000 });
      // Let the «agency confirmed» toast leave before the capture.
      await page.waitForTimeout(3200);
      await page.evaluate(() => window.scrollTo(0, 0));
    },
  },
];
