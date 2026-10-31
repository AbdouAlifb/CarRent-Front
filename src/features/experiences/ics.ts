import type { Booking } from '@/services/domain';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const stamp = (iso: string, hm: string) => `${iso.replace(/-/g, '')}T${hm.replace(':', '')}00`;

/** An iCalendar event for the experience (local start time; the provider's duration is not in the booking). */
export function experienceIcs(b: Booking): string {
  const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Cardnd//Experiences//FR',
    'BEGIN:VEVENT',
    `UID:${b.id}@cardnd.com`,
    `DTSTAMP:${now}`,
    `DTSTART:${stamp(b.start, b.pickupTime)}`,
    `SUMMARY:${esc(b.title)}`,
    `LOCATION:${esc(b.place)}`,
    `DESCRIPTION:${esc(`Réservation ${b.ref} · présentez votre bon QR au guide.`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

/** Saves the booking as an .ics file. */
export function downloadIcs(b: Booking) {
  const url = URL.createObjectURL(new Blob([experienceIcs(b)], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `cardnd-${b.ref}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
