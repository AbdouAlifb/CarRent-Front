import { describe, expect, it } from 'vitest';
import { mapContractSignOpen, mapContractSignTeaser } from './contractSign';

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
});
