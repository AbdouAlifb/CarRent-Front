import React from 'react';
import { Activity, ActivityOption } from './types';
import axiosAuth from '../../core/services/axiosInstance';
import { useLanguage } from '../../core/context/LanguageContext';
export const ActivitySupplierContent: React.FC<{ activity: Activity; option?: ActivityOption | null }> = ({ activity, option }) => {
  const { translations } = useLanguage();
  const t = translations.activities?.supplier || {};
  return <div className="activity-supplier-content">
    {!!activity.itineraryDays?.length && <section><h3>{t.itinerary}</h3>{activity.itineraryDays.map((d, i) => <article key={i}><h4>{d.title}</h4><ul>{d.stops.map((s,j) => <li key={j}>{s}</li>)}</ul>{(d.details || []).map((s,j) => <p key={j}>{s.label}{s.optional ? ` — ${t.optional}` : ''}{s.alternative ? ` / ${s.alternative}` : ''}{s.durationMinutes != null ? ` · ${s.durationMinutes} min` : ''}{s.altitudeMeters != null ? ` · ${s.altitudeMeters} m` : ''}{s.walkingHours != null ? ` · ${s.walkingHours} h` : ''}{s.entryFeeMinor != null ? ` · ${s.entryFeeMinor / 100} ${s.currency}` : ''}{s.conditions ? ` · ${s.conditions}` : ''}</p>)}{d.overnight && <p>{t.overnight}: {d.overnight}</p>}{d.accommodation && <p>{t.accommodation}: {d.accommodation}</p>}{!!d.meals.length && <p>{t.meals}: {d.meals.join(', ')}</p>}</article>)}</section>}
    {!!option?.includes?.length && <section><h3>{t.optionIncludes}</h3><ul>{option.includes.map((s,i) => <li key={i}>{s}</li>)}</ul></section>}
    {!!option?.excludes?.length && <section><h3>{t.optionExcludes}</h3><ul>{option.excludes.map((s,i) => <li key={i}>{s}</li>)}</ul></section>}
    {!!option?.serviceRoles?.length && <section><h3>{t.roles}</h3>{option.serviceRoles.map((r,i) => <p key={i}>{r.role}: {r.languages.join(', ')}</p>)}</section>}
    {option?.timing === 'indicative' && <p><strong>{t.indicative}</strong> — {option.timingInstructions}</p>}
    {option?.validity && (option.validity.mode || option.validity.value || ['entry_ticket', 'city_pass'].includes(activity.categoryKey || '')) && <p>{t.ticketValidity}: {option.validity.mode === 'ticket_datetime' ? t.ticketDateTime : option.validity.value && (!option.validity.mode || option.validity.mode === 'window') ? `${option.validity.value} ${t.validityUnits?.[option.validity.unit || ''] || option.validity.unit || ''}` : t.validityUnspecified}</p>}
    {option?.durationDisplay?.kind === 'estimated' && <p>{t.estimatedDuration}: {option.durationDisplay.value} min</p>}
    {option?.durationDisplay?.kind === 'unknown' && <p>{t.durationUnknown}</p>}
    {option?.durationDisplay?.kind === 'days' && <p>{option.durationDisplay.value} {t.days} / {option.durationDisplay.nights || 0} {t.nights}</p>}
    {option?.dedicatedGuide && <p>{t.dedicatedGuide}</p>}
    {option?.requirements?.providerApprovalRequired && <p>{t.providerReview}</p>}
    {activity.ticketDelivery?.required && <p><strong>{t.separateTicket}</strong> {activity.ticketDelivery.instructions}</p>}
    {activity.cancellationTerms?.notes && <p>{activity.cancellationTerms.notes}</p>}
    {activity.waiverRequired && <section><h3>{t.waiver}</h3><p>{activity.waiver?.instructions || t.onSiteSignature}</p>{activity.waiver?.documentUrl && /^https:\/\//i.test(activity.waiver.documentUrl) && <a href={activity.waiver.documentUrl} target="_blank" rel="noopener noreferrer">{t.waiverDocument}</a>}</section>}
  </div>;
};
export const BookingQuestions: React.FC<{ option: ActivityOption | null; answers: Record<string,string>; onChange: (key:string,value:string) => void }> = ({ option, answers, onChange }) => <>
  {(option?.bookingQuestions || []).map(q => <div key={q.key} className="activity-checkout__field">
    <label htmlFor={`question-${q.key}`}>{q.label}{q.required ? ' *' : ''}</label>
    {q.type === 'select' ? <select id={`question-${q.key}`} required={q.required} value={answers[q.key] || ''} onChange={e => onChange(q.key,e.target.value)}><option value="">—</option>{(q.choices || []).map(c => <option key={c}>{c}</option>)}</select>
      : <input id={`question-${q.key}`} type={q.type === 'time' ? 'time' : 'text'} maxLength={1000} required={q.required} value={answers[q.key] || ''} onChange={e => onChange(q.key,e.target.value)} />}
  </div>)}
</>;

export const ProviderTicketsPanel: React.FC<{ reservation: any }> = ({ reservation }) => {
  const { translations } = useLanguage();
  const t = translations.activities?.supplier || {};
  const [message, setMessage] = React.useState('');
  const [sending, setSending] = React.useState(false);
  if (!reservation.activityDetails?.ticketDeliveryRequired) return null;
  const tickets = reservation.providerTickets;
  return <section className="activity-checkout__block">
    <strong>{t.separateTicket}</strong><p>{tickets?.status === 'issued' ? t.ticketIssued : t.ticketPending}</p>
    {(tickets?.documents || []).map((d: any, i: number) => <p key={i}><a href={d.url} target="_blank" rel="noopener noreferrer">{d.title}</a></p>)}
    {tickets?.confirmedStartTime && <p>{t.confirmedTime}: {tickets.confirmedStartTime}</p>}
    {tickets?.instructions && <p>{tickets.instructions}</p>}
    {tickets?.status === 'issued' && <button type="button" disabled={sending} onClick={async () => { setSending(true); try { await axiosAuth.post(`/api/client/activity-reservations/${reservation._id}/provider-tickets/resend`); setMessage(t.ticketSent); } catch (e: any) { setMessage(e.response?.data?.message || t.ticketError); } finally { setSending(false); } }}>{t.resendTickets}</button>}
    {message && <p role="status">{message}</p>}
  </section>;
};

export const PostBookingContacts: React.FC<{ reservation: any }> = ({ reservation }) => {
  const { translations } = useLanguage();
  const t = translations.activities?.supplier || {};
  const info = reservation.postBookingInfo;
  if (!info?.contacts?.length && !info?.instructions) return null;
  return <section className="activity-checkout__block"><h3>{t.organiserContacts}</h3>
    {(info.contacts || []).map((c: any,i: number) => <div key={i}><strong>{c.role}</strong>{c.phone && <p><a href={`tel:${c.phone}`}>{c.phone}</a></p>}{c.instructions && <p>{c.instructions}</p>}</div>)}
    {info.instructions && <p>{info.instructions}</p>}
  </section>;
};
