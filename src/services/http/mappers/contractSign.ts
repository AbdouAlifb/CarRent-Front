/*
 * Remote contract signing (agency pack Phase 5): `/api/public/rental-sign/*` of CarRent-back
 * (`controllers/remoteSignController.js`). Public: the link's token (read from the page's URL fragment) and the
 * customer's code are the only credentials; both go out in POST bodies with `auth: 'none'`, never in a URL.
 */
import { z } from 'zod';
import { ApiError, type Api } from '../../api';
import { assetUrl } from './media';
import type { ContractSignKind, ContractSignOpen, ContractSignState, ContractSignTeaser, ContractSnapshot } from '../../domain';
import { MESSAGES, type HttpClient } from '../client';

const STATES: ContractSignState[] = ['pending', 'signed', 'signed_in_person', 'expired', 'locked', 'cancelled', 'closed', 'invalid'];
const s = z.string().nullish();
const n = z.number().nullish();
const kindOf = (v: unknown): ContractSignKind => (v === 'departure' ? 'departure' : 'terms');

const TeaserSchema = z.object({
  state: z.string(),
  kind: s,
  expiresAt: s,
  agency: z.object({ name: s, city: s }).nullish(),
  vehicle: z.object({ type: s, label: s, plate: s }).nullish(),
  rental: z.object({ start: s, end: s }).nullish(),
  contractNumber: s,
  attemptsLeft: n,
});

const SnapshotSchema = z.object({
  kind: s,
  contractNumber: s,
  issuedOn: s,
  agency: z.object({ name: s, address: s, phone: s, ice: s, rc: s }).nullish(),
  driver: z.object({ firstName: s, lastName: s, idType: s, idNumber: s, licenceNumber: s, birthDate: s }).nullish(),
  secondDriver: z.object({ firstName: s, lastName: s, idNumber: s }).nullish(),
  vehicle: z.object({ type: s, label: s, plate: s }).nullish(),
  rental: z.object({ start: s, end: s, pickupTime: s, returnTime: s, days: n }).nullish(),
  price: z.object({ perDay: n, rental: n, extras: z.array(z.object({ label: s, amount: n })).nullish(), total: n }).nullish(),
  caution: z.object({ type: s, label: s, amount: n }).nullish(),
  terms: s,
  departure: z.object({ kilometers: n, fuel: s, comments: s, diagram: s }).nullish(),
});

const OpenSchema = z.object({
  state: z.string(),
  kind: s,
  snapshot: SnapshotSchema.nullish(),
  changed: z.boolean().nullish(),
  expiresAt: s,
  signedAt: s,
  evidenceHash: s,
  signatureImage: s,
});

const SignSchema = z.object({ kind: s, signedAt: z.string(), evidenceHash: z.string() });

const wrap = <T extends z.ZodTypeAny>(data: T) => z.object({ data });

export function mapContractSignTeaser(r: z.infer<typeof TeaserSchema>): ContractSignTeaser {
  return {
    state: (STATES as string[]).includes(r.state) ? (r.state as ContractSignState) : 'invalid',
    kind: kindOf(r.kind),
    expiresAt: r.expiresAt ?? null,
    agencyName: r.agency?.name || '',
    agencyCity: r.agency?.city || '',
    vehicleType: r.vehicle?.type === 'bike' ? 'bike' : 'car',
    vehicleLabel: r.vehicle?.label || '',
    plate: r.vehicle?.plate || '',
    start: r.rental?.start || '',
    end: r.rental?.end || '',
    contractNumber: r.contractNumber || '',
    attemptsLeft: Math.max(0, Math.floor(r.attemptsLeft ?? 0)),
  };
}

/** `baseUrl`: the API origin — the damage diagram is a stored upload path, served by the API, not by this site. */
export function mapContractSnapshot(r: z.infer<typeof SnapshotSchema>, baseUrl = ''): ContractSnapshot {
  const num = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return {
    kind: kindOf(r.kind),
    contractNumber: r.contractNumber || '',
    issuedOn: r.issuedOn || '',
    agency: { name: r.agency?.name || '', address: r.agency?.address || '', phone: r.agency?.phone || '', ice: r.agency?.ice || '', rc: r.agency?.rc || '' },
    driver: {
      firstName: r.driver?.firstName || '',
      lastName: r.driver?.lastName || '',
      idType: r.driver?.idType || '',
      idNumber: r.driver?.idNumber || '',
      licenceNumber: r.driver?.licenceNumber || '',
      birthDate: r.driver?.birthDate || '',
    },
    secondDriver: r.secondDriver
      ? { firstName: r.secondDriver.firstName || '', lastName: r.secondDriver.lastName || '', idNumber: r.secondDriver.idNumber || '' }
      : null,
    vehicle: { type: r.vehicle?.type === 'bike' ? 'bike' : 'car', label: r.vehicle?.label || '', plate: r.vehicle?.plate || '' },
    rental: {
      start: r.rental?.start || '',
      end: r.rental?.end || '',
      pickupTime: r.rental?.pickupTime || '',
      returnTime: r.rental?.returnTime || '',
      days: num(r.rental?.days),
    },
    price: {
      perDay: num(r.price?.perDay),
      rental: num(r.price?.rental),
      extras: (r.price?.extras || []).map((e) => ({ label: e.label || '', amount: num(e.amount) })),
      total: num(r.price?.total),
    },
    caution: { type: r.caution?.type || 'none', label: r.caution?.label || '', amount: num(r.caution?.amount) },
    terms: r.terms || '',
    departure: r.departure
      ? {
          kilometers: typeof r.departure.kilometers === 'number' ? r.departure.kilometers : null,
          fuel: r.departure.fuel || '',
          comments: r.departure.comments || '',
          diagram: assetUrl(baseUrl, r.departure.diagram),
        }
      : null,
  };
}

export function mapContractSignOpen(r: z.infer<typeof OpenSchema>, baseUrl = ''): ContractSignOpen {
  return {
    state: r.state === 'signed' ? 'signed' : 'pending',
    kind: kindOf(r.kind),
    snapshot: r.snapshot ? mapContractSnapshot(r.snapshot, baseUrl) : null,
    changed: r.changed === true,
    expiresAt: r.expiresAt ?? null,
    signedAt: r.signedAt ?? null,
    evidenceHash: r.evidenceHash || '',
    // Only an image the server built (never a remote URL).
    signatureImage: /^data:image\/(png|jpeg|webp);base64,/.test(r.signatureImage || '') ? (r.signatureImage as string) : '',
  };
}

const BASE = '/api/public/rental-sign';

/** The signing-page block of the http Api. */
export function createContractSignApi(http: HttpClient): Api['contractSign'] {
  return {
    view: async (token) => mapContractSignTeaser((await http.post(`${BASE}/view`, { auth: 'none', json: { token }, schema: wrap(TeaserSchema) })).data),
    open: async (token, code) => {
      // Raw: a wrong code's answer carries `attemptsLeft`, which the page shows as the server counts it.
      const r = await http.raw('POST', `${BASE}/open`, { auth: 'none', json: { token, code } });
      const body = (r.body ?? {}) as { code?: string; message?: string; attemptsLeft?: number; data?: unknown };
      if (r.status < 200 || r.status >= 300) {
        const kind = r.status === 401 ? 'unauthorized' : r.status === 404 ? 'not_found' : 'invalid';
        throw new ApiError(body.message || MESSAGES.badResponse, kind, {
          status: r.status,
          serverCode: body.code,
          attemptsLeft: typeof body.attemptsLeft === 'number' ? body.attemptsLeft : undefined,
        });
      }
      const parsed = OpenSchema.safeParse(body.data);
      if (!parsed.success) throw new ApiError(MESSAGES.badResponse, 'unavailable', { status: r.status, serverCode: 'BAD_RESPONSE' });
      return mapContractSignOpen(parsed.data, http.baseUrl);
    },
    sign: async (token, code, signature, points, consent) => {
      const form = new FormData();
      form.append('token', token);
      form.append('code', code);
      form.append('consent', 'true');
      form.append('consentText', consent.text);
      form.append('lang', consent.lang);
      form.append('points', String(Math.round(points)));
      form.append('signature', signature, 'signature.png');
      const r = (await http.post(`${BASE}/sign`, { auth: 'none', form, schema: wrap(SignSchema) })).data;
      return { kind: kindOf(r.kind), signedAt: r.signedAt, evidenceHash: r.evidenceHash };
    },
  };
}

/** The server code of a signing-page error (`WRONG_CODE`, `LINK_LOCKED`…), or ''. */
export const signErrorCode = (e: unknown): string => (e instanceof ApiError ? e.details.serverCode || '' : '');
