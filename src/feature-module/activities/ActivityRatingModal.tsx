import React, { useState } from 'react';
import axiosAuth from '../../core/services/axiosInstance';
import { useLanguage } from '../../core/context/LanguageContext';

interface Props {
  show: boolean;
  reservationId: string;
  activityTitle?: string;
  onClose: () => void;
  onSubmitted?: () => void;
}

const DIMENSIONS = [
  { key: 'knowledge',     defaultLabel: 'Connaissances du guide' },
  { key: 'fun',           defaultLabel: 'Plaisir / ambiance' },
  { key: 'value',         defaultLabel: 'Rapport qualité-prix' },
  { key: 'communication', defaultLabel: 'Communication' },
  { key: 'accuracy',      defaultLabel: 'Conformité à la description' },
] as const;

type DimKey = typeof DIMENSIONS[number]['key'];

const Stars: React.FC<{ value: number; onChange: (v: number) => void }> = ({ value, onChange }) => (
  <div style={{ display: 'inline-flex', gap: 4 }}>
    {[1, 2, 3, 4, 5].map(n => (
      <button key={n} type="button" onClick={() => onChange(n)}
        style={{
          width: 28, height: 28, border: 'none', background: 'transparent', cursor: 'pointer',
          fontSize: 24, lineHeight: '24px',
          color: n <= value ? '#f59e0b' : '#cbd5e1',
        }}
        aria-label={`${n} étoile${n > 1 ? 's' : ''}`}
      >★</button>
    ))}
  </div>
);

const ActivityRatingModal: React.FC<Props> = ({ show, reservationId, activityTitle, onClose, onSubmitted }) => {
  const { translations } = useLanguage();
  const t = translations?.activities?.rating || {};

  const [ratings, setRatings] = useState<Record<DimKey, number>>({
    knowledge: 0, fun: 0, value: 0, communication: 0, accuracy: 0,
  });
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!show) return null;

  const allRated = DIMENSIONS.every(d => ratings[d.key] > 0);

  const handleSubmit = async () => {
    if (!allRated) {
      setError(t.allRequired || 'Notez chaque dimension avant de soumettre.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await axiosAuth.post(`/api/client/activity-reservations/${reservationId}/rating`, {
        ...ratings,
        comment,
      });
      onSubmitted?.();
      onClose();
    } catch (e: any) {
      setError(e.response?.data?.message || e.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true"
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
      <div style={{ width: 'min(92vw, 480px)', background: '#fff', borderRadius: 14, padding: 24, maxHeight: '90vh', overflowY: 'auto' }}>
        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
          {t.title || 'Évaluer votre expérience'}
        </h3>
        {activityTitle && (
          <p style={{ margin: '6px 0 16px', fontSize: 14, color: '#64748b' }}>{activityTitle}</p>
        )}

        {DIMENSIONS.map(d => (
          <div key={d.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
            <span style={{ fontSize: 13, color: '#475569' }}>{t[d.key] || d.defaultLabel}</span>
            <Stars value={ratings[d.key]} onChange={v => setRatings(r => ({ ...r, [d.key]: v }))} />
          </div>
        ))}

        <div style={{ marginTop: 14 }}>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 5 }}>
            {t.commentLabel || 'Commentaire (optionnel)'}
          </label>
          <textarea value={comment} onChange={e => setComment(e.target.value)} rows={4} maxLength={2000}
            style={{ width: '100%', border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 10px', fontSize: 13, outline: 'none', resize: 'vertical', boxSizing: 'border-box' }}
            placeholder={t.commentPlaceholder || 'Partagez votre expérience...'}
          />
        </div>

        {error && (
          <div style={{ marginTop: 10, fontSize: 13, color: '#dc2626' }}>{error}</div>
        )}

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
          <button type="button" onClick={onClose} disabled={submitting}
            style={{ height: 36, padding: '0 16px', background: '#fff', color: '#475569', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>
            {t.cancel || 'Annuler'}
          </button>
          <button type="button" onClick={handleSubmit} disabled={submitting || !allRated}
            style={{ height: 36, padding: '0 18px', background: allRated ? '#0f766e' : '#cbd5e1', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: submitting || !allRated ? 'not-allowed' : 'pointer' }}>
            {submitting ? (t.submitting || 'Envoi…') : (t.submit || 'Envoyer mon avis')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ActivityRatingModal;
