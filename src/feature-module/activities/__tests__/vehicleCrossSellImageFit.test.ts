import { readFileSync } from 'fs';
import path from 'path';

/**
 * The vehicle cross-sell row on /activities showed press shots of whole cars
 * inside a 4/3 tile with `object-fit: cover`, so every image was cropped to fill
 * and the bumpers were cut off at the card edge. Vehicles are contained
 * everywhere else in the storefront; this row was the outlier.
 */
const css = readFileSync(
  path.join(process.cwd(), 'src', 'feature-module', 'activities', 'vehicleCrossSellRow.css'),
  'utf8'
);

const imgRule = css.slice(
  css.indexOf('.vcs-card__img {'),
  css.indexOf('.vcs-card:hover .vcs-card__img')
);

describe('vehicle cross-sell image fit', () => {
  test('the vehicle image is contained, never cropped to fill', () => {
    expect(imgRule).toMatch(/object-fit:\s*contain/);
    expect(imgRule).not.toMatch(/object-fit:\s*cover/);
  });

  test('it is centred in its tile', () => {
    expect(imgRule).toMatch(/object-position:\s*center/);
    const wrapRule = css.slice(
      css.indexOf('.vcs-card__img-wrap {'),
      css.indexOf('.vcs-card__img {')
    );
    expect(wrapRule).toMatch(/align-items:\s*center/);
    expect(wrapRule).toMatch(/justify-content:\s*center/);
  });

  test('the tile keeps its 4/3 ratio and rounded clip', () => {
    const wrapRule = css.slice(
      css.indexOf('.vcs-card__img-wrap {'),
      css.indexOf('.vcs-card__img {')
    );
    expect(wrapRule).toMatch(/aspect-ratio:\s*4\/3/);
    expect(wrapRule).toMatch(/overflow:\s*hidden/);
  });
});
