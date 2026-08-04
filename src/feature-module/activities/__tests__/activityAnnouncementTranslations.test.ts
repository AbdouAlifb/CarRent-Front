import en from '../../../translations/en.json';
import fr from '../../../translations/fr.json';

describe('activities landing announcement translations', () => {
  it.each([
    ['fr', fr],
    ['en', en],
  ])('provides complete %s copy with the 5%% car benefit', (_locale, messages) => {
    const popup = messages.activitiesAnnouncementPopup;

    expect(popup.tag).toBeTruthy();
    expect(popup.title).toBeTruthy();
    expect(popup.titleLine2).toBeTruthy();
    expect(popup.description).toBeTruthy();
    expect(popup.discountLabel).toBeTruthy();
    expect(popup.close).toBeTruthy();
    expect(`${popup.titleLine2} ${popup.description}`).toMatch(/5\s?%/);
  });
});
