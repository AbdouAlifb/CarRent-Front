import type { Booking } from '@/services/domain';

const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/** Local ("floating") date-time: the rental happens at the agency's local time. */
const local = (date: string, time: string) => `${date.replace(/-/g, '')}T${time.replace(':', '')}00`;
const utcStamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** An iCalendar event for the rental period (pickup → return). */
export function bookingIcs(b: Booking, now = new Date()): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Cardnd//Storefront//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${b.id}@cardnd.com`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${local(b.start, b.pickupTime)}`,
    `DTEND:${local(b.end, b.returnTime)}`,
    `SUMMARY:${escape(`Location ${b.title} · Cardnd`)}`,
    `LOCATION:${escape(b.place)}`,
    `DESCRIPTION:${escape(`Réservation ${b.ref}. Présentez votre bon QR et le code PIN à l’agence, avec votre permis et une pièce d’identité.`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.join('\r\n')}\r\n`;
}

/** Downloads the .ics file (opens in the user's calendar app). */
export function downloadBookingIcs(b: Booking) {
  const url = URL.createObjectURL(new Blob([bookingIcs(b)], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `cardnd-${b.ref}.ics`;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
