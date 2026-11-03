import type { Booking } from '@/services/domain';
import { bookingIcs } from './ics';

const booking: Booking = {
  id: 'b-1',
  ref: 'CDN-48247',
  kind: 'vehicle',
  status: 'confirmed',
  title: 'Renault Clio 2025',
  image: '',
  city: 'Marrakech',
  start: '2026-11-13',
  end: '2026-11-17',
  pickupTime: '10:00',
  returnTime: '10:30',
  place: 'Récupération en agence · Marrakech',
  days: 4,
  total: 1196,
  payOnline: 1196,
  deposit: 5000,
  pin: '4817',
  agency: 'Agence partenaire vérifiée · Marrakech',
};

describe('bookingIcs', () => {
  it('spans pickup → return for a vehicle, with escaped text', () => {
    const ics = bookingIcs(booking, new Date('2026-10-23T10:00:00Z'));
    expect(ics).toContain('DTSTART:20261113T100000');
    expect(ics).toContain('DTEND:20261117T103000');
    expect(ics).toContain('LOCATION:Récupération en agence · Marrakech');
    expect(ics).toContain(
      'DESCRIPTION:Réservation CDN-48247. Présentez votre bon QR et le code PIN à l’agence\\, avec',
    );
    expect(ics.endsWith('\r\n')).toBe(true);
  });
  it('has no end for an experience', () => {
    const ics = bookingIcs({ ...booking, kind: 'experience', title: 'Agafay' });
    expect(ics).not.toContain('DTEND');
    expect(ics).toContain('SUMMARY:Agafay');
  });
});
