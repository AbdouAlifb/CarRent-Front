import {
  AGENCY_SECTION,
  SUPPORT_SECTION,
  agencyName,
  agencySubtitle,
  bookingHandle,
  buildInboxSections,
  canClientWrite,
  isAgencyConversation,
  isAgencyThreadClosed,
  messageAlignment,
} from '../services/agencyChat';

// Storefront side of the client ⇄ agency channel — the two-section messages page.
// Mirrors Cardnd_Mobile/__tests__/agencyChat.test.ts on purpose: the storefront and
// the app are separate builds with no shared module, so both restate the rules and
// both are covered. If a rule changes here it must change there too.

const RES_ID = '665f1a2b3c4d5e6f7a8b9c0d';

const support = (over: any = {}): any => ({
  _id: 'sup1',
  channel: 'support',
  status: 'active',
  lastMessage: { content: 'Bonjour', senderModel: 'user', sentAt: '2026-07-28T10:00:00Z' },
  updatedAt: '2026-07-28T10:00:00Z',
  ...over,
});

const agency = (over: any = {}): any => ({
  _id: 'ag-conv-1',
  channel: 'agency',
  status: 'active',
  agency: { _id: 'ag1', name: 'Agence Atlas' },
  agencyParty: { agency: 'ag1', closesAt: '2026-08-20T00:00:00Z' },
  reservation: { _id: RES_ID, car: { brand: 'Dacia', subBrand: 'Duster' } },
  lastMessage: { content: 'À quelle heure ?', senderModel: 'client', sentAt: '2026-07-28T11:00:00Z' },
  updatedAt: '2026-07-28T11:00:00Z',
  ...over,
});

describe('channel separation', () => {
  it('only an explicitly stamped thread is an agency thread', () => {
    expect(isAgencyConversation(agency())).toBe(true);
    expect(isAgencyConversation(support())).toBe(false);
  });

  it('a legacy row with no channel counts as support, never agency', () => {
    expect(isAgencyConversation({ _id: 'x' } as any)).toBe(false);
    expect(isAgencyConversation(null)).toBe(false);
  });
});

describe('buildInboxSections', () => {
  it('pins Assistance on top and puts Mes agences below (D3)', () => {
    expect(buildInboxSections([agency(), support()]).map(s => s.key))
      .toEqual([SUPPORT_SECTION, AGENCY_SECTION]);
  });

  it('never emits an empty section', () => {
    expect(buildInboxSections([support()]).map(s => s.key)).toEqual([SUPPORT_SECTION]);
    expect(buildInboxSections([agency()]).map(s => s.key)).toEqual([AGENCY_SECTION]);
    expect(buildInboxSections([])).toEqual([]);
    expect(buildInboxSections(null)).toEqual([]);
  });

  it('sorts agency threads most-recent-first', () => {
    const old = agency({ _id: 'old', lastMessage: { content: 'x', senderModel: 'client', sentAt: '2026-07-01T00:00:00Z' } });
    const recent = agency({ _id: 'new', lastMessage: { content: 'y', senderModel: 'client', sentAt: '2026-07-28T00:00:00Z' } });
    const section = buildInboxSections([old, recent]).find(s => s.key === AGENCY_SECTION)!;
    expect(section.data.map((c: any) => c._id)).toEqual(['new', 'old']);
  });

  it('keeps closed threads listed — history stays readable', () => {
    expect(buildInboxSections([agency({ status: 'archived' })])[0].data).toHaveLength(1);
  });
});

describe('closure (D5)', () => {
  const now = new Date('2026-07-28T12:00:00Z');

  it('open while closesAt is in the future', () => {
    expect(isAgencyThreadClosed(agency(), now)).toBe(false);
  });

  it('archived is closed regardless of closesAt', () => {
    expect(isAgencyThreadClosed(agency({ status: 'archived' }), now)).toBe(true);
  });

  it('a passed closesAt closes it even while active', () => {
    expect(isAgencyThreadClosed(agency({ agencyParty: { agency: 'ag1', closesAt: '2026-07-01T00:00:00Z' } }), now)).toBe(true);
  });

  it('a missing conversation counts as closed', () => {
    expect(isAgencyThreadClosed(null, now)).toBe(true);
  });
});

describe('canClientWrite', () => {
  const now = new Date('2026-07-28T12:00:00Z');

  it("the server's canWrite wins, so the composer can't disagree with the send guard", () => {
    expect(canClientWrite(agency({ canWrite: false }), now)).toBe(false);
    expect(canClientWrite(agency({ canWrite: true, status: 'archived' }), now)).toBe(true);
  });

  it('falls back to closesAt for list payloads', () => {
    expect(canClientWrite(agency(), now)).toBe(true);
    expect(canClientWrite(agency({ status: 'archived' }), now)).toBe(false);
  });

  it('no conversation means no composer', () => {
    expect(canClientWrite(null, now)).toBe(false);
  });
});

describe('messageAlignment', () => {
  it("the client's own messages are 'own'", () => {
    expect(messageAlignment({ senderModel: 'client' } as any)).toBe('own');
  });

  it("an AGENCY message is 'other' — the old isClient check would have mis-sided it", () => {
    // The storefront previously tested `senderModel === 'client'` for "sent" and
    // treated everything else as a support agent. On this channel the counterparty
    // is 'agency', which must render as received, not sent.
    expect(messageAlignment({ senderModel: 'agency' } as any)).toBe('other');
  });

  it("a support agent's message is still 'other'", () => {
    expect(messageAlignment({ senderModel: 'user' } as any)).toBe('other');
  });

  it('system messages are centred whichever way they are marked', () => {
    expect(messageAlignment({ senderModel: 'system' } as any)).toBe('system');
    expect(messageAlignment({ senderModel: 'agency', contentType: 'system' } as any)).toBe('system');
    expect(messageAlignment(null)).toBe('system');
  });

  it('a mobile agency admin (client DOC) posting as the agency stays on the agency side', () => {
    const msg: any = { senderModel: 'agency', senderIdentity: { kind: 'client', id: 'c9', name: 'Youssef' } };
    expect(messageAlignment(msg)).toBe('other');
    expect(messageAlignment(msg)).not.toBe('own');
  });
});

describe('labels', () => {
  it('names the agency, never a person', () => {
    expect(agencyName(agency())).toBe('Agence Atlas');
  });

  it('falls back to the vehicle agency, then to a generic French label', () => {
    expect(agencyName({ reservation: { car: { agencyId: { name: 'Agence Sahara' } } } } as any)).toBe('Agence Sahara');
    expect(agencyName({} as any)).toBe('Agence');
    expect(agencyName(null)).toBe('Agence');
  });

  it('builds the subtitle from vehicle + booking handle', () => {
    expect(agencySubtitle(agency())).toBe('Dacia Duster · 7A8B9C0D');
  });

  it('degrades gracefully without a populated reservation', () => {
    expect(agencySubtitle(agency({ reservation: RES_ID }))).toBe('7A8B9C0D');
    expect(agencySubtitle(agency({ reservation: null }))).toBe('');
    expect(bookingHandle(agency({ reservation: {} }))).toBeNull();
  });
});
