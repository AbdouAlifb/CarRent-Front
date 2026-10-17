import React, { useEffect, useRef, useState } from 'react';
import axiosAuth from '../../core/services/axiosInstance';
import { useLanguage } from '../../core/context/LanguageContext';
export default function ActivityEligibilityRequest({ activityId, option, date, participantCount, onChange, authenticated, onLogin }: any) {
  const { translations } = useLanguage(); const t = translations.activities?.eligibility || {};
  const [wanted,setWanted] = useState(false), [free,setFree] = useState<any>({ adults:0, children:0, infants:0 }), [proof,setProof] = useState(''), [request,setRequest] = useState<any>(null), [error,setError] = useState(''), [busy,setBusy] = useState(false);
  const currentSelection = useRef('');
  const key = JSON.stringify([activityId,option?._id,!!option?.eligibilityPolicy?.enabled,date,participantCount]);
  currentSelection.current = key;
  const storageKey = `activity-eligibility:${key}`;
  useEffect(() => {
    let active = true;
    let remembered: string | null = null;
    try { remembered = localStorage.getItem(storageKey); } catch (_) { /* Storage is optional. */ }
    const requested = !!option?.eligibilityPolicy?.enabled && (wanted || !!remembered);
    setBusy(false); setError('');
    setRequest(null); setFree({adults:0,children:0,infants:0}); setWanted(requested); onChange({requested,grantId:null});
    if (remembered && authenticated && option?.eligibilityPolicy?.enabled) {
      setBusy(true);
      axiosAuth.get(`/api/client/activity-eligibility/${remembered}`).then(({data}:any) => {
        if (active) { setRequest(data); onChange({requested:true,grantId:data.status==='approved' && !data.reservation ? data._id:null}); }
      }).catch(() => { if(active) { try { localStorage.removeItem(storageKey); } catch (_) { /* Storage is optional. */ } } }).finally(()=>{if(active)setBusy(false);});
    }
    return () => { active = false; };
  }, [key, authenticated]); // eslint-disable-line

  const valid = ['adults','children','infants'].every(k => Number.isInteger(free[k]) && free[k]>=0 && free[k] <= participantCount[k]) && Object.values(free).some((n:any)=>n>0);
  const update = (r:any) => { try { localStorage.setItem(storageKey, r._id); } catch (_) { /* Storage is optional. */ } setRequest(r); onChange({requested:true,grantId:r.status==='approved' && !r.reservation ? r._id:null}); };
  const send = async () => { const selection = key; if(!authenticated){onLogin();return;} setBusy(true);setError('');try { const {data}=await axiosAuth.post('/api/client/activity-eligibility',{activityId,optionId:option._id,date,participantCount,freeCount:free,proofReference:proof});if (currentSelection.current === selection) update(data); } catch(e:any){setError(e.response?.data?.message || t.error);}finally{setBusy(false);} };
  const refresh = async () => {const selection = key;setBusy(true);setError('');try { const {data}=await axiosAuth.get(`/api/client/activity-eligibility/${request._id}`);if (currentSelection.current === selection) update(data); }catch(e:any){setError(e.response?.data?.message || t.error);}finally{setBusy(false);}};
  if (!option?.eligibilityPolicy?.enabled) return null;
  return <section className="activity-checkout__block"><label><input type="checkbox" disabled={busy} checked={wanted} onChange={e=>{setWanted(e.target.checked);if(!e.target.checked){try{localStorage.removeItem(storageKey);}catch(_) { /* Storage is optional. */ }}onChange({requested:e.target.checked,grantId:e.target.checked && request?.status==='approved'?request._id:null});}} /> {t.title}</label>{wanted && <><p>{option.eligibilityPolicy.instructions}</p><p>{t.beforePayment}</p>{!request && <>{['adults','children','infants'].map(k=><div className="activity-checkout__field" key={k}><label>{t[k]}</label><input type="number" min={0} max={participantCount[k]} value={free[k]} onChange={e=>setFree({...free,[k]:Number(e.target.value)})} /></div>)}<div className="activity-checkout__field"><label>{t.proof}</label><textarea maxLength={500} value={proof} onChange={e=>setProof(e.target.value)} /></div><button type="button" disabled={busy || !valid || !proof.trim()} onClick={send}>{authenticated?t.request:t.login}</button></>}{request && <><p role="status">{t[request.reservation ? 'used' : request.status]}</p>{request.reviewNote && <p>{request.reviewNote}</p>}{(request.status==='rejected' || request.reservation) && <button type="button" disabled={busy} onClick={()=>{try{localStorage.removeItem(storageKey);}catch(_) { /* Storage is optional. */ }setRequest(null);setProof('');onChange({requested:true,grantId:null});}}>{t.newRequest}</button>}<button type="button" disabled={busy} onClick={refresh}>{t.refresh}</button></>}{error && <p role="alert">{error}</p>}</>}</section>;
}
