/**
 * Activities vertical kill switch — ON (post-launch state).
 *
 * Proves the switch is a switch and not a removal: flipping the flag brings the
 * Expériences tab back as a real link. Counterpart to activitiesKillSwitch.off.test.tsx.
 */
jest.mock('../../../core/featureFlags', () => ({ ACTIVITIES_ENABLED: true }));

import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../../../core/context/LanguageContext';
import CategoryToggle from '../../common/CategoryToggle';

describe('CategoryToggle with activities on', () => {
  beforeEach(() => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <LanguageProvider>
          <CategoryToggle />
        </LanguageProvider>
      </MemoryRouter>
    );
  });

  test('the Expériences tab is a real link to /activities', () => {
    const tab = screen.getByText(/Expériences|Experiences/i).closest('[role="tab"]');

    expect(tab!.tagName).toBe('A');
    expect(tab).toHaveAttribute('href', '/activities');
    expect(tab).not.toHaveAttribute('aria-disabled');
  });

  test('the NEW badge is back and the "Bientôt" pill is gone', () => {
    expect(screen.getByText('NEW')).toBeInTheDocument();
    expect(screen.queryByText(/Bientôt|Coming Soon/i)).toBeNull();
  });
});
