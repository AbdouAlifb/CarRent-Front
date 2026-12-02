import { describe, expect, it } from 'vitest';
import { ApiError } from '../../api';
import type { HttpClient } from '../client';
import { createContractSignApi, mapContractSignOpen, mapContractSignTeaser } from './contractSign';

describe('contract signing mappers', () => {
  it('maps the link view, unknown states becoming invalid', () => {
    const v = mapContractSignTeaser({
      state: 'pending', kind: 'terms', expiresAt: '2026-12-06T10:00:00.000Z', agency: { name: 'Atlas Cars', city: 'Agadir' },
      vehicle: { type: 'car', label: 'Dacia Logan', plate: '24680-ب-1' }, rental: { start: '2026-12-05', end: '2026-12-08' },
      contractNumber: '2026-0042', attemptsLeft: 5,
    });
    expect(v).toMatchObject({ state: 'pending', kind: 'terms', agencyName: 'Atlas Cars', plate: '24680-ب-1', attemptsLeft: 5 });
    expect(mapContractSignTeaser({ state: 'weird' }).state).toBe('invalid');
  });

  it('maps the contract and keeps only a server-built signature image', () => {
    const o = mapContractSignOpen({
      state: 'signed', kind: 'departure', signedAt: '2026-12-05T10:00:00.000Z', evidenceHash: 'ab', signatureImage: 'https://evil.example/x.png',
      snapshot: { kind: 'departure', driver: { firstName: 'Nadia', idNumber: '••••4567' }, price: { total: 960, extras: [{ label: 'Siège', amount: 60 }] },
        departure: { kilometers: 40250, fuel: '3/4' } },
    });
    expect(o.signatureImage).toBe('');
    expect(o.snapshot).toMatchObject({ kind: 'departure', driver: { firstName: 'Nadia', idNumber: '••••4567' }, price: { total: 960, extras: [{ label: 'Siège', amount: 60 }] }, departure: { kilometers: 40250, fuel: '3/4', comments: '' } });
    expect(mapContractSignOpen({ state: 'pending', signatureImage: 'data:image/png;base64,AAAA' }).signatureImage).toBe('data:image/png;base64,AAAA');
  });

  it('serves the damage diagram from the API origin, never a path relative to this site', () => {
    const o = mapContractSignOpen({ state: 'pending', snapshot: { departure: { diagram: '/uploads/offline-reservations/d.png' } } }, 'https://api.cardnd.com');
    expect(o.snapshot?.departure?.diagram).toBe('https://api.cardnd.com/uploads/offline-reservations/d.png');
    expect(mapContractSignOpen({ state: 'pending', snapshot: { departure: { diagram: '' } } }, 'https://api.cardnd.com').snapshot?.departure?.diagram).toBe('');
  });

  it('a wrong code carries the attempts the server has left; the token and code go in the body', async () => {
    const calls: unknown[] = [];
    const http = {
      baseUrl: 'https://api.cardnd.com',
      raw: async (method: string, path: string, o: unknown) => {
        calls.push([method, path, o]);
        return { status: 401, body: { success: false, code: 'WRONG_CODE', message: 'Code incorrect', attemptsLeft: 2 } };
      },
    } as unknown as HttpClient;
    const err = await createContractSignApi(http).open('tok', '1234').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.details).toMatchObject({ status: 401, serverCode: 'WRONG_CODE', attemptsLeft: 2 });
    expect(calls[0]).toEqual(['POST', '/api/public/rental-sign/open', { auth: 'none', json: { token: 'tok', code: '1234' } }]);
  });

  it('sends the consent sentence and the page language with the signature', async () => {
    let form: FormData | null = null;
    const http = {
      baseUrl: '',
      post: async (_path: string, o: { form: FormData }) => {
        form = o.form;
        return { data: { kind: 'terms', signedAt: '2026-12-02T10:00:00.000Z', evidenceHash: 'ab' } };
      },
    } as unknown as HttpClient;
    await createContractSignApi(http).sign('tok', '4567', new Blob(['x']), 30, { text: 'قرأت وأوافق على العقد', lang: 'ar' });
    const f = form as unknown as FormData;
    expect(f.get('consentText')).toBe('قرأت وأوافق على العقد');
    expect(f.get('lang')).toBe('ar');
    expect(f.get('points')).toBe('30');
  });
});
