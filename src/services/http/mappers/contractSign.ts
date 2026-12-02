/*
 * Remote contract signing (agency pack Phase 5): `/api/public/rental-sign/*` of CarRent-back
 * (`controllers/remoteSignController.js`). Public: the link's token (read from the page's URL fragment) and the
 * customer's code are the only credentials; both go out in POST bodies with `auth: 'none'`, never in a URL.
 */
import { z } from 'zod';
import { ApiError, type Api } from '../../api';
import type { ContractSignKind, ContractSignOpen, ContractSignState, ContractSignTeaser, ContractSnapshot } from '../../domain';
import type { HttpClient } from '../client';

const STATES: ContractSignState[] = ['pending', 'signed', 'signed_in_person', 'expired', 'locked', 'cancelled', 'invalid'];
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

export function mapContractSnapshot(r: z.infer<typeof SnapshotSchema>): ContractSnapshot {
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
          diagram: r.departure.diagram || '',
        }
      : null,
  };
}

export function mapContractSignOpen(r: z.infer<typeof OpenSchema>): ContractSignOpen {
  return {
    state: r.state === 'signed' ? 'signed' : 'pending',
    kind: kindOf(r.kind),
    snapshot: r.snapshot ? mapContractSnapshot(r.snapshot) : null,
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
    open: async (token, code) =>
      mapContractSignOpen((await http.post(`${BASE}/open`, { auth: 'none', json: { token, code }, schema: wrap(OpenSchema) })).data),
    sign: async (token, code, signature, points) => {
      const form = new FormData();
      form.append('token', token);
      form.append('code', code);
      form.append('consent', 'true');
      form.append('points', String(Math.round(points)));
      form.append('signature', signature, 'signature.png');
      const r = (await http.post(`${BASE}/sign`, { auth: 'none', form, schema: wrap(SignSchema) })).data;
      return { kind: kindOf(r.kind), signedAt: r.signedAt, evidenceHash: r.evidenceHash };
    },
  };
}

/** The server code of a signing-page error (`WRONG_CODE`, `LINK_LOCKED`…), or ''. */
export const signErrorCode = (e: unknown): string => (e instanceof ApiError ? e.details.serverCode || '' : '');
