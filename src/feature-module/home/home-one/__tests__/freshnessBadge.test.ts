/**
 * Park phase 2 badge on the storefront search card (T7).
 *
 * The badge is decoration driven by an opt-in API field, so what must hold is:
 * it renders only when the field is present, it is never compared to false (an
 * older backend simply omits it, and the card must look exactly as before), the
 * copy comes from the translation catalogs, and its styles reserve no space.
 */
import fs from 'fs';
import path from 'path';

const read = (p: string) => fs.readFileSync(path.join(__dirname, p), 'utf8');

const cardSource = read('../CarCard.tsx');
const scssSource = read('../../../../style/scss/components/CarCards.scss');

describe('CarCard badge wiring', () => {
  it('renders only when the additive field is present', () => {
    expect(cardSource).toContain('car.availabilityConfirmedToday && (');
    expect(cardSource).not.toMatch(/availabilityConfirmedToday\s*(===|!==)/);
  });

  it('declares the field as optional, so the old response still type-checks', () => {
    expect(cardSource).toMatch(/availabilityConfirmedToday\?:\s*boolean/);
  });

  it('takes its copy from the language context, never a literal', () => {
    expect(cardSource).toContain('translations.home.CarCard.confirmedToday');
    expect(cardSource).not.toContain('Disponibilité confirmée');
  });

  it('follows the repo rule: styling in SCSS, no inline style object', () => {
    expect(cardSource).toContain('className="card__confirmed-today"');
    expect(scssSource).toContain('.card__confirmed-today');
  });

  it('reserves no space when absent — it is inline, not a fixed-height block', () => {
    const rule = scssSource.slice(scssSource.indexOf('.card__confirmed-today'));
    expect(rule).toContain('display: inline-flex');
    expect(rule).not.toMatch(/min-height|height:\s*\d+px;[\s\S]{0,40}\.dot/);
  });
});

describe('translations', () => {
  const fr = require('../../../../translations/fr.json');
  const en = require('../../../../translations/en.json');

  it('has French copy — the product copy', () => {
    expect(fr.home.CarCard.confirmedToday).toBe("Disponibilité confirmée aujourd'hui");
  });

  it('has English copy too', () => {
    expect(en.home.CarCard.confirmedToday).toBeTruthy();
  });
});
