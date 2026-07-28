import React, { useEffect, useState } from 'react';
import axios from 'axios';
import BASE_URL from '../../config';
import ActivityCard from './ActivityCard';
import { Activity } from './types';
import { useLanguage } from '../../core/context/LanguageContext';
import { ACTIVITIES_ENABLED } from '../../core/featureFlags';
import './activities.css';

interface Props {
  city?: string;
  from?: string;
  to?: string;
  title?: string;
  subtitle?: string;
  limit?: number;
}

const ActivityCrossSell: React.FC<Props> = ({ city, from, to, title, subtitle, limit = 6 }) => {
  const { translations } = useLanguage();
  const t = translations?.activities || {};
  const tc = t.crossSell || {};

  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Activities not launched publicly yet → never call the API, never render.
    if (!ACTIVITIES_ENABLED || !city) { setActivities([]); setLoading(false); return; }
    setLoading(true);
    const params: Record<string, string | number> = { city, limit };
    if (from) params.from = from;
    if (to)   params.to   = to;
    axios.get(`${BASE_URL}/api/client/cross-sell/activities`, { params } as any)
      .then(r => setActivities(Array.isArray(r.data) ? r.data : []))
      .catch(() => setActivities([]))
      .finally(() => setLoading(false));
  }, [city, from, to, limit]);

  if (!ACTIVITIES_ENABLED) return null;
  if (loading) return null;
  if (activities.length === 0) return null;

  return (
    <section className="activity-crosssell">
      <div className="activity-crosssell__header">
        <h2 className="activity-crosssell__title">{title || tc.title || 'Complétez votre séjour'}</h2>
        {(subtitle || tc.subtitle) && (
          <p className="activity-crosssell__subtitle">
            {subtitle || tc.subtitle || `Expériences populaires à ${city}`}
          </p>
        )}
      </div>
      <div className="activity-crosssell__rail">
        {activities.map(a => (
          <div key={a._id} className="activity-crosssell__item">
            <ActivityCard activity={a} />
          </div>
        ))}
      </div>
    </section>
  );
};

export default ActivityCrossSell;
